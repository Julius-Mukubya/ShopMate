/* One shape for every Aire BI topic: the question, what is shown, how to read it. */
import { h, p, table, tip } from '../types';
import type { Block, Topic } from '../types';

export const analysis = (
    slug: string,
    title: string,
    about: {
        question: string;
        shows: [string, string][];
        read: string;
        extra?: Block[];
        keywords?: string;
    },
): Topic => ({
    id: slug,
    title,
    keywords: `${about.question} ${about.keywords ?? ''}`,
    open: { section: 'bi', record: slug, label: `Open ${title}` },
    blocks: [
        p(`**The question it answers:** ${about.question}`),
        h('What you see'),
        table(['On the page', 'What it represents'], ...about.shows),
        tip(about.read),
        ...(about.extra ?? []),
    ],
});
