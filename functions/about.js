// Serves the built page with the saved portal content filled in (see functions/_lib/page.js).
import { servePage } from "./_lib/page.js";

export const onRequest = servePage;
