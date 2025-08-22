export declare function findPerson(query: string): Promise<{
    streamable: {
        label: string;
    }[];
    full: any[];
}>;
export declare function getProfile(entityId: string): Promise<any>;
export declare function rememberNote(entityId: string, text: string): Promise<{
    ok: boolean;
    noteId: any;
}>;
export declare function semanticSearch(query: string, k: number): Promise<any>;
export declare function getSecretValue(secretName: string): Promise<string>;
//# sourceMappingURL=svc.d.ts.map