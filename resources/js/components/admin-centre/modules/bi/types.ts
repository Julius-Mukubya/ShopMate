export type ModuleMeta = {
    id: string;
    label: string;
    description: string;
    filters: string[];
    views: Record<string, string>;
    basis: boolean;
    granularity: boolean;
};

export type Catalogue = {
    modules: ModuleMeta[];
    periods: Record<string, string>;
    compares: Record<string, string>;
    granularities: Record<string, string>;
    bases: Record<string, string>;
    timezone: string;
};

export type Go = { module: string; view?: string };

export type Tile = {
    label: string;
    value: number | string | null;
    kind: string;
    delta: number | null;
    deltaKind: 'percent' | 'points';
    previous: number | null;
    hint?: string;
    note?: string | null;
    tone?: string | null;
    metric?: string;
    headline?: boolean;
    go?: Go;
};

export type Column = { key: string; label: string; kind: string };

export type Row = Record<string, string | number | boolean | null | undefined>;

export type Block =
    | { type: 'note'; tone: string; title: string | null; text: string }
    | { type: 'unavailable'; title: string; text: string }
    | {
          type: 'summary';
          title: string;
          lines?: string[];
          items?: { label: string; value: string; tone?: string }[];
      }
    | {
          type: 'attention';
          title: string;
          note?: string;
          items: { label: string; value: number; go?: Go }[];
      }
    | {
          type: 'bars';
          title: string;
          kind: string;
          note: string;
          shape?: 'ranking' | 'sequence';
          items: { label: string; value: number; note?: string }[];
      }
    | {
          type: 'distribution';
          title: string;
          note: string;
          breakdowns: Record<
              string,
              {
                  label: string;
                  kind: string;
                  measure?: string;
                  note?: string;
                  items: { label: string; value: number }[];
              }
          >;
      }
    | {
          type: 'series';
          title: string;
          kind: string;
          note: string;
          hasCompare: boolean;
          compareLabel: string | null;
          points: { label: string; value: number; compare?: number | null }[];
      }
    | {
          type: 'table';
          title: string;
          columns: Column[];
          rows: Row[];
          total: number;
          truncated: boolean;
          note: string;
          sort: string | null;
      }
    | {
          type: 'funnel';
          title: string;
          note?: string;
          steps: {
              key: string;
              label: string;
              sessions: number;
              rate: number | null;
              drop: number | null;
          }[];
      }
    | {
          type: 'heatmap';
          title: string;
          note?: string;
          money?: boolean;
          rows: string[];
          cols: string[];
          cells: number[][];
      }
    | {
          type: 'cohort';
          title: string;
          note?: string;
          columns: { key: string; label: string }[];
          rows: Record<string, string | number | null>[];
      }
    | {
          type: 'points';
          title: string;
          note?: string;
          points: { label: string; lat: number; lng: number; note?: string }[];
      }
    | {
          type: 'insights';
          title: string;
          rows: Insight[];
          lastRun: string | null;
          canGenerate: boolean;
          empty: string;
      }
    | {
          type: 'settings';
          title: string;
          note: string;
          fields: SettingField[];
          seasons: Season[];
          groups: {
              key: string;
              label: string;
              help: string;
              toggle: boolean;
              enabled: boolean;
          }[];
      }
    | {
          type: 'exports';
          title: string;
          note: string;
          rows: {
              id: number;
              report: string;
              format: string;
              status: string;
              rows: number;
              created: string;
              expires: string | null;
              ready: boolean;
          }[];
      }
    | {
          type: 'templates';
          title: string;
          note: string;
          items: {
              key: string;
              label: string;
              module: string;
              view: string;
              about: string;
              moduleLabel: string;
          }[];
      }
    | {
          type: 'spend';
          title: string;
          rows: {
              id: number;
              source: string;
              campaign: string;
              spent_on: string;
              amount: number;
              note: string | null;
          }[];
      };

export type Insight = {
    id: number;
    type: string;
    tone: string;
    title: string;
    body: string;
    module: string;
    subject: string | null;
    period: string;
    compare?: string | null;
    limits?: string | null;
    figures: Record<string, number | string> | null;
    sample: number;
    action: string;
    status: string;
    generated_at: string;
};

export type SettingField = {
    key: string;
    label: string;
    type: 'bool' | 'int';
    help: string;
    min?: number;
    max?: number;
    value: number | boolean;
};

export type Season = { name: string; from: string; to: string };

export type Coverage = {
    tracking: boolean;
    behaviour_since: string | null;
    orders_since: string | null;
    last_event: string | null;
};

export type ModuleData = {
    id: string;
    title: string;
    description: string;
    period: {
        key: string;
        label: string;
        from: string;
        to: string;
        days: number;
        compare: {
            key: string;
            label: string;
            from: string | null;
            to: string | null;
        } | null;
        timezone: string;
    };
    view: string;
    tiles: Tile[];
    blocks: Block[];
    coverage: Coverage;
    generated_at: string;
};

/** Everything the screen can change; mirrored in the address bar so a view can be shared. */
export type Query = {
    module: string;
    view: string;
    period: string;
    from: string;
    to: string;
    compare: string;
    compare_from: string;
    compare_to: string;
    granularity: string;
    basis: string;
    filters: Record<string, string[]>;
};
