/* The chapters in reading order, and the search over them. */
import { biBasicsChapters } from './content/bi-basics';
import { biCustomerChapters } from './content/bi-customers';
import { biMarketChapters } from './content/bi-market';
import { biSalesChapters } from './content/bi-sales';
import { contentChapters } from './content/content';
import { moneyChapters } from './content/money';
import { startChapters } from './content/start';
import { workChapters } from './content/work';
import type { Block, Chapter, Topic } from './types';

export const chapters: Chapter[] = [
    ...startChapters,
    ...workChapters,
    ...moneyChapters,
    ...contentChapters,
    ...biBasicsChapters,
    ...biSalesChapters,
    ...biCustomerChapters,
    ...biMarketChapters,
];

export const chapterOf = (id: string | null) =>
    chapters.find((chapter) => chapter.id === id);

/** The address of a topic inside the guide: chapter and topic together. */
export const address = (chapter: string, topic?: string) =>
    topic ? `${chapter}~${topic}` : chapter;

const textOf = (block: Block): string => {
    switch (block.kind) {
        case 'p':
        case 'h':
        case 'note':
            return block.text;
        case 'list':
            return block.items.join(' ');
        case 'table':
            return [...block.head, ...block.rows.flat()].join(' ');
        case 'example':
            return [block.title, ...block.lines].join(' ');
        case 'flow':
            return [block.title, ...block.steps].join(' ');
        case 'chart':
            return [block.title, ...block.rows.map((row) => row[0])].join(' ');
    }
};

const plain = (text: string) => text.replaceAll('**', '');

/** Words that carry no meaning in a question such as "how do I see what sells". */
const IGNORED = new Set(
    'a an and are can do does for how i in is it me my of on or see show the to want what where which who why with find'.split(
        ' ',
    ),
);

export type Hit = {
    chapter: Chapter;
    topic: Topic;
    snippet: string;
};

const index = chapters.flatMap((chapter) =>
    chapter.topics.map((topic) => ({
        chapter,
        topic,
        title: topic.title.toLowerCase(),
        keys: `${topic.keywords ?? ''} ${chapter.title}`.toLowerCase(),
        body: plain(topic.blocks.map(textOf).join(' · ')),
    })),
);

/** Topics that match what was typed, the best first. Title matches count most, then keywords, then the text. */
export function search(query: string, limit = 12): Hit[] {
    const all = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    const meant = all.filter((word) => !IGNORED.has(word));
    const words = meant.length > 0 ? meant : all;

    if (words.length === 0) {
        return [];
    }

    return index
        .map((entry) => {
            const body = entry.body.toLowerCase();
            let score = 0;
            let found = 0;

            for (const word of words) {
                // A plural typed finds the singular too.
                const stem =
                    word.length > 3 && word.endsWith('s')
                        ? word.slice(0, -1)
                        : word;
                const points =
                    (entry.title.includes(stem) ? 10 : 0) +
                    (entry.keys.includes(stem) ? 5 : 0) +
                    (body.includes(stem) ? 1 : 0);

                score += points;
                found += points > 0 ? 1 : 0;
            }

            const first = words.find((word) => body.includes(word));
            const at = first ? body.indexOf(first) : 0;
            const from = Math.max(0, at - 50);

            return {
                chapter: entry.chapter,
                topic: entry.topic,
                score: found * 100 + score,
                found,
                snippet: `${from > 0 ? '…' : ''}${entry.body.slice(from, from + 140)}…`,
            };
        })
        .filter((hit) => hit.found >= Math.ceil(words.length / 2))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
}
