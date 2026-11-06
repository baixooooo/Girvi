import type { AuthShopMembership, AuthUser, DemoSessionData } from "@girvii/contracts";
import type { Shop, ShopMembership } from "@girvii/database";

declare global {
  namespace Express {
    interface Request {
      id?: string;
      auth?: {
        userId?: string | null;
        sessionId?: string | null;
        secondFactorVerified?: boolean;
        getToken?: () => Promise<string | null>;
      };
      user?: AuthUser;
      userShops?: AuthShopMembership[];
      currentShop?: Shop;
      currentMembership?: ShopMembership;
      isDemo?: boolean;
      demoToken?: string;
      demoSession?: DemoSessionData;
    }
  }
}

export {};
