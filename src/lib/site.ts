export const NAME = "Sunup";
export const DESCRIPTION = "A dashboard for the owner of a home-services company. It opens with what needs a person today: leads without a reply, quotes that are about to end, and jobs without a technician.";
/** Set SITE_URL for a domain of your own. On Vercel, the project's production address is used without it. */
export const SITE_URL = (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3007")).replace(/\/$/, "");
export const MAKER = { name: "Nishant Dev", href: "https://www.nishantdev.online/" };
