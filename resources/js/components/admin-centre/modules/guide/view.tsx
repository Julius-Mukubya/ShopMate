import {
    ArrowDown,
    ArrowRight,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    Lightbulb,
    Search,
    TriangleAlert,
    X,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { card, useCentre } from '@/components/admin-centre/kit';
import { address, chapterOf, chapters, search } from './book';
import type { Block, Chapter } from './types';

/** **Stressed** words inside a line of text. */
const rich = (text: string): ReactNode =>
    text
        .split('**')
        .map((part, i) =>
            i % 2 === 1 ? (
                <strong key={i}>{part}</strong>
            ) : (
                <Fragment key={i}>{part}</Fragment>
            ),
        );

function BlockView({ block }: { block: Block }) {
    switch (block.kind) {
        case 'p':
            return <p className="leading-relaxed">{rich(block.text)}</p>;
        case 'h':
            return <h4 className="pt-1 font-semibold">{block.text}</h4>;
        case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul';

            return (
                <Tag
                    className={`space-y-1 pl-5 leading-relaxed ${block.ordered ? 'list-decimal' : 'list-disc'}`}
                >
                    {block.items.map((item) => (
                        <li key={item}>{rich(item)}</li>
                    ))}
                </Tag>
            );
        }
        case 'table':
            return (
                <div className="overflow-x-auto rounded-lg border border-line">
                    <table className="w-full min-w-[20rem] text-left">
                        <thead className="bg-page text-xs text-muted-ink">
                            <tr>
                                {block.head.map((cell) => (
                                    <th
                                        key={cell}
                                        scope="col"
                                        className="px-3 py-2 font-medium"
                                    >
                                        {cell}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {block.rows.map((row) => (
                                <tr key={row.join('|')}>
                                    {row.map((cell, i) => (
                                        <td
                                            key={i}
                                            className={`px-3 py-2 align-top ${i === 0 ? 'font-medium' : ''}`}
                                        >
                                            {rich(cell)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
        case 'example':
            return (
                <aside className="rounded-lg border-l-4 border-brand bg-brand-light p-3">
                    <p className="text-xs font-semibold tracking-wide text-brand uppercase">
                        Example · {block.title}
                    </p>
                    {block.lines.map((line) => (
                        <p key={line} className="mt-1 leading-relaxed">
                            {rich(line)}
                        </p>
                    ))}
                </aside>
            );
        case 'note': {
            const warning = block.tone === 'warn';
            const Icon = warning ? TriangleAlert : Lightbulb;

            return (
                <aside
                    className={`flex gap-2 rounded-lg p-3 ${warning ? 'bg-amber-50 text-amber-900' : 'bg-page'}`}
                >
                    <Icon
                        aria-label={warning ? 'Take care' : 'Tip'}
                        role="img"
                        className="mt-0.5 size-4 shrink-0"
                    />
                    <p className="leading-relaxed">{rich(block.text)}</p>
                </aside>
            );
        }
        case 'flow':
            return (
                <figure className="rounded-lg border border-line p-3">
                    <figcaption className="mb-2 text-xs font-semibold text-muted-ink">
                        {block.title}
                    </figcaption>
                    <ol className="flex flex-col items-stretch gap-1 md:flex-row md:flex-wrap md:items-center">
                        {block.steps.map((step, i) => (
                            <li
                                key={step}
                                className="flex flex-col items-center gap-1 md:flex-row"
                            >
                                {i > 0 && (
                                    <>
                                        <ArrowRight
                                            aria-hidden="true"
                                            className="hidden size-4 text-muted-ink md:block"
                                        />
                                        <ArrowDown
                                            aria-hidden="true"
                                            className="size-4 text-muted-ink md:hidden"
                                        />
                                    </>
                                )}
                                <span className="w-full rounded-lg border border-brand-soft bg-brand-light px-3 py-1.5 text-center text-[13px] font-medium">
                                    {step}
                                </span>
                            </li>
                        ))}
                    </ol>
                </figure>
            );
        case 'chart': {
            const most = Math.max(...block.rows.map((row) => row[1]), 1);

            return (
                <figure className="rounded-lg border border-line p-3">
                    <figcaption className="mb-2 text-xs font-semibold text-muted-ink">
                        {block.title}
                    </figcaption>
                    <ul className="space-y-1.5">
                        {block.rows.map(([label, value]) => (
                            <li
                                key={label}
                                className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2 text-[13px]"
                            >
                                <span className="truncate">{label}</span>
                                <span className="h-3 overflow-hidden rounded-full bg-page">
                                    <span
                                        className="block h-full rounded-full bg-brand"
                                        style={{
                                            width: `${(value / most) * 100}%`,
                                        }}
                                    />
                                </span>
                                <span className="text-right tabular-nums">
                                    {value.toLocaleString('en-UG')}
                                </span>
                            </li>
                        ))}
                    </ul>
                </figure>
            );
        }
    }
}

function Contents({
    current,
    open,
}: {
    current: string;
    open: (chapter: string) => void;
}) {
    const parts = [...new Set(chapters.map((chapter) => chapter.part))];

    return (
        <nav aria-label="Guide contents" className="space-y-3">
            {parts.map((part) => (
                <div key={part}>
                    <p className="px-2 text-[11px] font-semibold tracking-wider text-muted-ink uppercase">
                        {part}
                    </p>
                    <ul>
                        {chapters
                            .filter((chapter) => chapter.part === part)
                            .map((chapter) => (
                                <li key={chapter.id}>
                                    <button
                                        type="button"
                                        onClick={() => open(chapter.id)}
                                        aria-current={
                                            chapter.id === current
                                                ? 'page'
                                                : undefined
                                        }
                                        className={`min-h-9 w-full rounded-lg px-2 text-left text-sm ${chapter.id === current ? 'bg-brand-light font-semibold text-brand' : 'hover:bg-page'}`}
                                    >
                                        {chapter.title}
                                    </button>
                                </li>
                            ))}
                    </ul>
                </div>
            ))}
        </nav>
    );
}

export function SystemGuide({ record }: { record: string | null }) {
    const { go } = useCentre();
    const [chapterId, topicId] = (record ?? '').split('~');
    const chapter: Chapter = chapterOf(chapterId) ?? chapters[0];
    const [query, setQuery] = useState('');
    const [contents, setContents] = useState(false);
    const hits = useMemo(() => search(query), [query]);
    const at = chapters.indexOf(chapter);

    const read = (chapter: string, topic?: string) => {
        setQuery('');
        setContents(false);
        go('guide', address(chapter, topic));
    };

    // Going to a topic moves the page to it.
    useEffect(() => {
        if (topicId) {
            document
                .getElementById(`guide-${topicId}`)
                ?.scrollIntoView({ block: 'start' });
        }
    }, [record, topicId]);

    const turn =
        'flex min-h-11 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-semibold hover:bg-page';

    return (
        <div className="space-y-3">
            <div className={`${card} p-3`}>
                <label className="relative block">
                    <span className="sr-only">Search the guide</span>
                    <Search
                        aria-hidden="true"
                        className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-ink"
                    />
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && hits[0]) {
                                read(hits[0].chapter.id, hits[0].topic.id);
                            }
                        }}
                        placeholder="Search the guide, for example “what are people not buying”"
                        className="h-11 w-full rounded-lg border border-line bg-white pr-10 pl-9 text-sm"
                    />
                    {query !== '' && (
                        <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => setQuery('')}
                            className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center"
                        >
                            <X aria-hidden="true" className="size-4" />
                        </button>
                    )}
                </label>
                {query.trim() !== '' && (
                    <div aria-live="polite" className="mt-2">
                        {hits.length === 0 ? (
                            <p className="p-2 text-sm text-muted-ink">
                                Nothing matches. Try one word, such as “refund”
                                or “search”.
                            </p>
                        ) : (
                            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
                                {hits.map((hit) => (
                                    <li key={hit.chapter.id + hit.topic.id}>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                read(
                                                    hit.chapter.id,
                                                    hit.topic.id,
                                                )
                                            }
                                            className="w-full px-2 py-2 text-left hover:bg-page"
                                        >
                                            <span className="block text-sm font-semibold text-brand">
                                                {hit.topic.title}
                                            </span>
                                            <span className="block text-xs text-muted-ink">
                                                {hit.chapter.title} ·{' '}
                                                {hit.snippet}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}
            </div>

            <div className="grid gap-3 xl:grid-cols-[16rem_minmax(0,1fr)]">
                <div>
                    <button
                        type="button"
                        aria-expanded={contents}
                        onClick={() => setContents(!contents)}
                        className={`${turn} w-full justify-center xl:hidden`}
                    >
                        <BookOpen aria-hidden="true" className="size-4" />
                        Contents
                    </button>
                    <div
                        className={`${card} mt-2 p-2 xl:sticky xl:top-20 xl:mt-0 xl:block xl:max-h-[calc(100svh-6rem)] xl:overflow-y-auto ${contents ? '' : 'hidden'}`}
                    >
                        <Contents current={chapter.id} open={read} />
                    </div>
                </div>

                <article className="min-w-0 space-y-3 text-sm">
                    <header className={`${card} p-4`}>
                        <p className="text-xs font-semibold text-muted-ink">
                            {chapter.part} · Chapter {at + 1} of{' '}
                            {chapters.length}
                        </p>
                        <h2 className="mt-1 text-xl font-bold">
                            {chapter.title}
                        </h2>
                        <p className="mt-1 text-muted-ink">{chapter.summary}</p>
                        <ul className="mt-3 flex flex-wrap gap-1.5">
                            {chapter.topics.map((topic) => (
                                <li key={topic.id}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            read(chapter.id, topic.id)
                                        }
                                        className="rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:border-brand hover:text-brand"
                                    >
                                        {topic.title}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </header>

                    {chapter.topics.map((topic) => (
                        <section
                            key={topic.id}
                            id={`guide-${topic.id}`}
                            aria-label={topic.title}
                            className={`${card} scroll-mt-20 space-y-3 p-4`}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-base font-bold">
                                    {topic.title}
                                </h3>
                                {topic.open && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            go(
                                                topic.open!.section,
                                                topic.open!.record ?? null,
                                            )
                                        }
                                        className="flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-brand hover:bg-brand-light"
                                    >
                                        <ExternalLink
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                        {topic.open.label}
                                    </button>
                                )}
                            </div>
                            {topic.blocks.map((block, i) => (
                                <BlockView key={i} block={block} />
                            ))}
                        </section>
                    ))}

                    <nav
                        aria-label="Chapters"
                        className="flex flex-wrap justify-between gap-2"
                    >
                        {at > 0 ? (
                            <button
                                type="button"
                                onClick={() => read(chapters[at - 1].id)}
                                className={turn}
                            >
                                <ChevronLeft
                                    aria-hidden="true"
                                    className="size-4"
                                />
                                {chapters[at - 1].title}
                            </button>
                        ) : (
                            <span />
                        )}
                        {at < chapters.length - 1 && (
                            <button
                                type="button"
                                onClick={() => read(chapters[at + 1].id)}
                                className={turn}
                            >
                                {chapters[at + 1].title}
                                <ChevronRight
                                    aria-hidden="true"
                                    className="size-4"
                                />
                            </button>
                        )}
                    </nav>
                </article>
            </div>
        </div>
    );
}
