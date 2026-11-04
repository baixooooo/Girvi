// Express request augmentation

declare global {
  namespace Express {
    interface Request {
      id?: string;
    }
  }
}

export {};
