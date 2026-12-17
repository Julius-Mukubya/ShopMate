/*
 * The System Guide is a small book kept in the code: parts hold chapters, chapters hold topics, and a topic is a list
 * of simple blocks. Keeping it as data lets the same text be read on the page and searched.
 *
 * Text may use **double stars** to stress a word.
 */
import type { SectionId } from '@/components/admin-centre/nav';

export type Block =
    | { kind: 'p'; text: string }
    | { kind: 'h'; text: string }
    | { kind: 'list'; items: string[]; ordered: boolean }
    | { kind: 'table'; head: string[]; rows: string[][] }
    | { kind: 'example'; title: string; lines: string[] }
    | { kind: 'note'; tone: 'tip' | 'warn'; text: string }
    | { kind: 'flow'; title: string; steps: string[] }
    | { kind: 'chart'; title: string; rows: [string, number][] };

export type Topic = {
    id: string;
    title: string;
    /** Extra words people might search for. */
    keywords?: string;
    /** The Admin Centre page this topic explains. */
    open?: { section: SectionId; record?: string; label: string };
    blocks: Block[];
};

export type Chapter = {
    id: string;
    part: string;
    title: string;
    summary: string;
    topics: Topic[];
};

export const p = (text: string): Block => ({ kind: 'p', text });
export const h = (text: string): Block => ({ kind: 'h', text });
export const list = (...items: string[]): Block => ({
    kind: 'list',
    items,
    ordered: false,
});
export const steps = (...items: string[]): Block => ({
    kind: 'list',
    items,
    ordered: true,
});
export const table = (head: string[], ...rows: string[][]): Block => ({
    kind: 'table',
    head,
    rows,
});
export const example = (title: string, ...lines: string[]): Block => ({
    kind: 'example',
    title,
    lines,
});
export const tip = (text: string): Block => ({
    kind: 'note',
    tone: 'tip',
    text,
});
export const warn = (text: string): Block => ({
    kind: 'note',
    tone: 'warn',
    text,
});
export const flow = (title: string, ...items: string[]): Block => ({
    kind: 'flow',
    title,
    steps: items,
});
export const chart = (title: string, ...rows: [string, number][]): Block => ({
    kind: 'chart',
    title,
    rows,
});

/** A topic about one Admin Centre page. */
export const page = (
    section: SectionId,
    label: string,
    title: string,
    blocks: Block[],
    keywords = '',
): Topic => ({
    id: section,
    title,
    keywords,
    open: { section, label: `Open ${label}` },
    blocks,
});
