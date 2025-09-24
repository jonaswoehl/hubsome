import type { Token, TokenRaw } from "@types";

export function extend(tokenItem: TokenRaw): Token {
    tokenItem._resource = "token";
    return tokenItem as Token;
}
