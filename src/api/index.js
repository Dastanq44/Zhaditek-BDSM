import config from '../../site.config.json';
import { createSupabaseApi } from './supabase.js';
import { createDemoApi } from './demo.js';

export const siteName = config.siteName || 'Zhaditek Library';

export const api =
  config.supabaseUrl && config.supabaseAnonKey
    ? createSupabaseApi(config.supabaseUrl, config.supabaseAnonKey)
    : createDemoApi();
