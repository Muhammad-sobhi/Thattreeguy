const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';
const STORAGE_URL = `${API_BASE_URL.replace(/\/api$/, '')}/storage/`;
const SITE_URL = import.meta.env.VITE_SITE_URL || 'https://thattreeguyts.com';

// Images are saved by path ("blog/abc.jpg") so articles keep working if the API address changes.
export const storageUrl = (path) => `${STORAGE_URL}${path}`;
export const storagePath = (url) => (url?.startsWith(STORAGE_URL) ? url.slice(STORAGE_URL.length) : null);

export const articleUrl = (slug) => `${SITE_URL}/blog/${slug}`;

/** What a visitor sees: "draft", "scheduled" (published with a future date) or "published". */
export const articleState = (post) => {
    if (post.status !== 'published') return 'draft';
    return new Date(post.published_at) > new Date() ? 'scheduled' : 'published';
};

export const STATE_STYLES = {
    draft: 'bg-gray-100 text-gray-500',
    scheduled: 'bg-amber-100 text-amber-700',
    published: 'bg-green-100 text-green-700',
};

export const errorMessage = (err, fallback) => {
    if (err.response?.status === 413) return 'This image is too large for the server.';
    const errors = err.response?.data?.errors;
    return errors ? Object.values(errors).flat().join(' ') : err.response?.data?.message || fallback;
};
