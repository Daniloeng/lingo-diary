import { vi } from "vitest";

export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
};

export const nav = { pathname: "/" };

export const useRouter = () => router;
export const usePathname = () => nav.pathname;

export class RedirectError extends Error {
  constructor(readonly url: string) {
    super(`NEXT_REDIRECT:${url}`);
  }
}

export const redirect = vi.fn((url: string) => {
  throw new RedirectError(url);
});
