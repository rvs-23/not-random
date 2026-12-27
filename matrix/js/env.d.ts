/// <reference types="vite/client" />

/** content/, read and checked by portfolio/vite-plugin.js. */
declare module "virtual:content" {
  type Branch = { name: string; aliases?: string[]; children?: Branch[] };
  const words: {
    name: string;
    title: string;
    bio: string;
    focus: string;
    welcome: string;
    loading: string[];
    phrases: string[];
    quotes: string[];
    links: { label: string; href: string; icon?: string }[];
    skills: Branch;
    hobbies: Branch;
    notes: { title: string; date: string; summary: string; url: string }[];
  };
  export default words;
}
