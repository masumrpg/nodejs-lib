import { createStoreAdapter } from "@masumdev/react-devtools";
import { useSyncExternalStore } from "react";

export interface DemoCartState {
  cartItems: number;
  activeFilter: string;
  plan: "free" | "pro" | "enterprise";
  optimizedMode: boolean;
}

export interface DemoUserState {
  name: string;
  role: "developer" | "maintainer" | "viewer";
  notifications: boolean;
}

const DEFAULT_CART: DemoCartState = {
  cartItems: 2,
  activeFilter: "all",
  plan: "pro",
  optimizedMode: false,
};

const DEFAULT_USER: DemoUserState = {
  name: "Ma'sum",
  role: "developer",
  notifications: true,
};

let cartState: DemoCartState = { ...DEFAULT_CART };
let userState: DemoUserState = { ...DEFAULT_USER };

const cartListeners = new Set<() => void>();
const userListeners = new Set<() => void>();

export function updateDemoCart(patch: Partial<DemoCartState>): void {
  cartState = { ...cartState, ...patch };
  for (const listener of cartListeners) listener();
}

export function updateDemoUser(patch: Partial<DemoUserState>): void {
  userState = { ...userState, ...patch };
  for (const listener of userListeners) listener();
}

export function resetDemoStores(): void {
  cartState = { ...DEFAULT_CART };
  userState = { ...DEFAULT_USER };
  for (const listener of cartListeners) listener();
  for (const listener of userListeners) listener();
}

export function useDemoCart(): DemoCartState {
  return useSyncExternalStore(
    (listener) => {
      cartListeners.add(listener);
      return () => {
        cartListeners.delete(listener);
      };
    },
    () => cartState,
    () => cartState,
  );
}

export function useDemoUser(): DemoUserState {
  return useSyncExternalStore(
    (listener) => {
      userListeners.add(listener);
      return () => {
        userListeners.delete(listener);
      };
    },
    () => userState,
    () => userState,
  );
}

export const demoStoreAdapters = [
  createStoreAdapter({
    name: "DemoCartStore",
    getState: () => cartState,
    subscribe: (listener) => {
      cartListeners.add(listener);
      return () => {
        cartListeners.delete(listener);
      };
    },
  }),
  createStoreAdapter({
    name: "DemoUserStore",
    getState: () => userState,
    subscribe: (listener) => {
      userListeners.add(listener);
      return () => {
        userListeners.delete(listener);
      };
    },
  }),
];
