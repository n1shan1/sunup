/** Every word that stands for a value in the database. */
export const SOURCES = { website_form: "Website", ai_receptionist: "AI receptionist", phone: "Phone", referral: "Referral" } as const;
export const URGENCIES = { emergency: "Emergency", soon: "Soon", flexible: "Flexible" } as const;
export const LEAD_STATUSES = { new: "New", contacted: "Contacted", booked: "Visit booked", quoted: "Quoted", won: "Won", lost: "Lost" } as const;
export const JOB_STATUSES = { scheduled: "Scheduled", on_the_way: "On the way", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled" } as const;
export const VISIT_STATUSES = { booked: "Booked", done: "Done", cancelled: "Cancelled" } as const;
export const ROLES = { owner: "Owner", staff: "Staff" } as const;

export type Source = keyof typeof SOURCES;
export type LeadStatus = keyof typeof LEAD_STATUSES;
export type JobStatus = keyof typeof JOB_STATUSES;
export type Role = keyof typeof ROLES;

/** The value's word, or the value itself if the database knows one that the app doesn't. */
export const word = (words: Record<string, string>, value: string) => words[value] ?? value;
export const isKey = <T extends object>(words: T, value: unknown): value is keyof T & string => typeof value === "string" && Object.hasOwn(words, value);

/** What each number means. The database calculates it by the same rule, in the "numbers" function. */
export const NUMBERS = {
  leads: { name: "Leads", rule: "Every lead that came in during the period, from any source.", counts: "the day the lead came in" },
  reply: { name: "First reply time", rule: "The median time from a lead coming in to your first message or call. Half of the leads waited less, half waited longer.", counts: "the day the lead came in" },
  visits: { name: "Booked visits", rule: "Visits booked during the period, without those that were cancelled.", counts: "the day the visit was booked" },
  booking: { name: "Booking rate", rule: "Leads from the period that got a visit, divided by all leads from the period.", counts: "the day the lead came in" },
  jobs: { name: "Won jobs", rule: "Quotes won during the period, without jobs that were cancelled later.", counts: "the day the customer said yes" },
  win: { name: "Win rate", rule: "Quotes won during the period, divided by quotes won or lost in it.", counts: "the day the customer answered" },
  money: { name: "Money received", rule: "Payments that went through during the period, minus refunds paid in it.", counts: "the day the money moved" },
} as const;
export type NumberKey = keyof typeof NUMBERS;
/** Rates and medians from fewer records than this say more about chance than about the business. */
export const ENOUGH = 10;

/** What the database functions refuse, in words that help. */
const REFUSALS: Record<string, string> = {
  not_found: "This record is no longer there. Go back to the list.",
  bad_text: "Write between 1 and 1,000 characters.",
  in_the_past: "That time has passed. Choose a later one.",
  closed: "This is already closed.",
  already_booked: "This lead already has a visit.",
  open_quote: "This lead has an open quote. Mark the quote as lost first.",
  owner_only: "Only the owner can do this.",
  decided: "This quote already has an answer.",
  bad_days: "Choose between 1 and 60 days.",
  nobody_assigned: "Assign a technician first.",
  wrong_step: "The job has moved on in the meantime. Check its status.",
  bad_zone: "Choose a time zone from the list.",
};
export const refusal = (message: string) => REFUSALS[message];
