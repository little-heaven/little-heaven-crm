// Endpoints that have not been ported to the MongoDB-backed route handlers yet.
// (The old Python/Postgres API cannot read this app's sessions or data.)
const notAvailable = () => Response.json({ detail: "This feature is not available yet in the new CRM backend." }, { status: 501 });
export { notAvailable as GET, notAvailable as POST, notAvailable as PUT, notAvailable as PATCH, notAvailable as DELETE };
