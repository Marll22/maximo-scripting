const PRODUCT_KEY = "SSRHPA_cd";
const BASE_URL = "https://www.ibm.com/docs";
const API_BASE = `${BASE_URL}/api/v1`;
const USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const headers = {
    "User-Agent": USER_AGENT,
    Accept: "application/json",
};
export async function searchDocs(query, start = 0, limit = 10) {
    const url = `${API_BASE}/search?query=${encodeURIComponent(query)}&lang=en&start=${start}&limit=${limit}&products=${PRODUCT_KEY}`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
        throw new Error(`Search failed: ${res.status} ${res.statusText}`);
    }
    return res.json();
}
export async function fetchToc() {
    const url = `${API_BASE}/toc/${PRODUCT_KEY}?lang=en`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
        throw new Error(`TOC fetch failed: ${res.status} ${res.statusText}`);
    }
    return res.json();
}
export async function fetchDocContent(href) {
    const url = `${API_BASE}/content/${href}?parsebody=true&lang=en`;
    const res = await fetch(url, {
        headers: { ...headers, Accept: "text/html" },
    });
    if (!res.ok) {
        throw new Error(`Content fetch failed: ${res.status} ${res.statusText}`);
    }
    return res.text();
}
