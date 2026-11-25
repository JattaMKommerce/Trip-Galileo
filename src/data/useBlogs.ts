import { useEffect, useState } from 'react';
import { BLOG_POSTS, BlogPost } from './blog';
import { img } from './images';
import { CRM_ENABLED, fetchCrmBlogs, stripHtml } from '../services/crm';

/** One shape for built-in guides and CRM blogs. */
export interface SiteBlog {
  slug: string;
  title: string;
  excerpt: string;
  imageUrl: string;
  category: string;
  readMinutes: number;
  date: string;
  sections?: BlogPost['sections'];
  html?: string;
  relatedDestination?: string;
}

const LOCAL: SiteBlog[] = BLOG_POSTS.map((p) => ({ ...p, imageUrl: img(p.image, 1200) }));

let cache: SiteBlog[] | null = null;
let inflight: Promise<SiteBlog[]> | null = null;

function load(): Promise<SiteBlog[]> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetchCrmBlogs()
      .then((list) =>
        list.length
          ? list.map((b) => ({
              slug: b.slug,
              title: b.title,
              excerpt: b.excerpt,
              imageUrl: b.image,
              category: 'Travel Guide',
              readMinutes: Math.max(2, Math.round(stripHtml(b.html).split(/\s+/).length / 200)),
              date: b.date || new Date().toISOString().slice(0, 10),
              html: b.html
            }))
          : LOCAL
      )
      .catch(() => LOCAL)
      .then((l) => (cache = l));
  }
  return inflight;
}

/** Blogs from the CRM (Website Settings → Blogs) when connected, otherwise the built-in guides. */
export function useBlogs(): { posts: SiteBlog[]; loading: boolean } {
  const [posts, setPosts] = useState<SiteBlog[]>(cache || (CRM_ENABLED ? [] : LOCAL));
  const [loading, setLoading] = useState(CRM_ENABLED && !cache);
  useEffect(() => {
    if (!CRM_ENABLED) return;
    let alive = true;
    load().then((l) => {
      if (alive) {
        setPosts(l);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, []);
  return { posts, loading };
}
