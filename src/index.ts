import { SortEnum } from "./types.js";
import { validateParams, paginateReviews } from "./utils.js";
import fetchSessionToken from "./extraction.js";
import { createClient } from "./client.js";

/**
 * Scrapes reviews from a given Google Maps URL.
 *
 * @param {string} url - The URL of the Google Maps location to scrape reviews from.
 * @param {Object} options - The options for scraping.
 * @param {string} [options.sort_type="relevant"] - The type of sorting for the reviews ("relevant", "newest", "highest_rating", "lowest_rating").
 * @param {string} [options.search_query=""] - The search query to filter reviews.
 * @param {string} [options.pages="max"] - The number of pages to scrape (default is "max"). If set to a number, it will scrape that number of pages (results will be 10 * pages) or until there are no more reviews.
 * @param {boolean} [options.clean=false] - Whether to return clean reviews or not.
 * @param {boolean} [options.experimental=false] - Whether to use the experimental BoqProxy endpoint.
 * @param {Record<string, string>} [options.cookies] - Cookies containing __Secure-1PSID for authentication (only used for listugcposts/experimental=false).
 * @returns {Promise<Array|number>} - Returns an array of reviews or 0 if no reviews are found.
 * @throws {Error} - Throws an error if the URL is not provided or if fetching reviews fails.
 */
// place_id format: hex CID like "0x317527b55ef75c61:0xa32a35994964b924"
const PLACE_ID_RE = /^0x[0-9a-f]+:0x[0-9a-f]+$/i;

export async function scraper(
    urlOrPlaceId: string,
    { sort_type = "relevant", search_query = "", pages = "max", clean = false, experimental = false, cookies = undefined }: any = {}
) {
    try {
        let placeId: string;

        if (PLACE_ID_RE.test(urlOrPlaceId)) {
            // Passed as raw place_id (hex CID), skip URL parsing
            placeId = urlOrPlaceId;
            validateParams("https://www.google.com/maps", sort_type, pages, clean);
        } else {
            validateParams(urlOrPlaceId, sort_type, pages, clean);
            const m = [...urlOrPlaceId.matchAll(/!1s([a-zA-Z0-9_:]+)!/g)];
            if (!m || !m[0] || !m[0][1]) {
                throw new Error("Invalid URL: could not extract place ID. Expected Google Maps URL or hex CID (e.g. 0xXXX:0xXXX).");
            }
            placeId = m[1]?.[1] ? m[1][1] : m[0][1];
        }

        const sortValue = SortEnum[sort_type as keyof typeof SortEnum] as 1 | 2 | 3 | 4;
        const client = createClient(cookies);

        if (experimental) {
            if (search_query) {
                console.warn("\x1b[33mWarning: The experimental GetLocalBoqProxy endpoint does not support search_query. The query will be ignored.\x1b[0m");
            }
            const { paginateBoqReviews } = await import("./experimental/utils.js");
            const reviews = await paginateBoqReviews(placeId, sortValue, pages, clean, client);
            if (!reviews || (Array.isArray(reviews) && reviews.length === 0)) {
                return 0;
            }
            return reviews;
        }

        const sessionToken = await fetchSessionToken(placeId, client);

        if (!sessionToken) {
            throw new Error("Could not fetch session token.");
        }

        await new Promise(r => setTimeout(r, 2000));

        const reviews = await paginateReviews(placeId, sortValue, pages, search_query, clean, sessionToken, client);

        if (!reviews || (Array.isArray(reviews) && reviews.length === 0)) {
            return 0;
        }

        return reviews;

    } catch (e) {
        console.error("Scraper Error:", e instanceof Error ? e.message : e);
        return 0;
    }
}

export { rotateCookies as rotate } from "./rotate.js";