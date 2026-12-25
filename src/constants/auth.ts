/** The HandyTrack backend on Azure. VozPuente uses only its login and session-check routes. */
export const AUTH_API_URL = 'https://realestate-api.azurewebsites.net';

/**
 * Who may use VozPuente. The backend also has other HandyTrack accounts, which must not get in.
 * Add emails to allow more people, or set to null to allow every account.
 */
export const ALLOWED_EMAILS: string[] | null = ['sourav.mukherjee.tr@gmail.com', 'sourav.techmail.tr@gmail.com'];
