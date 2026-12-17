export type User = {
    id: number;
    name: string;
    first_name: string | null;
    email: string;
    balance: number;
    profile_complete: boolean;
};

export type Auth = {
    user: User | null;
};
