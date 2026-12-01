declare global {
  namespace NodeJS {
    interface ProcessEnv {
      DATABASE_URL: string;
      FILE_PATH: string;
      OPENAI_BASE_URL: string;
      OPENAI_API_KEY: string;
      OPENAI_MODEL?: string;
      NODE_ENV?: 'development' | 'production';
    }
  }
}

export {};