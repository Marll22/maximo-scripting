export interface SearchResultTopic {
    title: string;
    fullurl: string;
    snippet: string;
    date: string;
    href: string;
    product: {
        key: string;
        label: string;
    };
    readTime: number;
    productBreadCrumb: string;
}
export interface SearchResponse {
    hits: number;
    start: number;
    previous: number;
    next: number;
    topics: SearchResultTopic[];
}
export interface TocItem {
    topicId: string;
    href: string;
    label: string;
    topics?: TocItem[];
}
export interface TocResponse {
    _id: string;
    toc: {
        href: string;
        label: string;
        topicId: string;
        topics: TocItem[];
    };
}
export declare function searchDocs(query: string, start?: number, limit?: number): Promise<SearchResponse>;
export declare function fetchToc(): Promise<TocResponse>;
export declare function fetchDocContent(href: string): Promise<string>;
