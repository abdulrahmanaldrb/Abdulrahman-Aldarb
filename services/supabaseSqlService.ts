
/**
 * Service to handle Admin Level SQL operations on Supabase.
 * This service allows executing raw SQL queries using the Service Role Key.
 */

// Define the response interface for the SQL execution
export interface SqlExecutionResult {
    result?: any[];
    error?: string;
    success: boolean;
}

/**
 * Executes a raw SQL query against a Supabase project using the Service Role Key.
 * This uses the generic SQL POST method.
 * 
 * @param projectUrl The base URL of the Supabase project (e.g., https://xyz.supabase.co)
 * @param serviceRoleKey The Service Role Key (secret) for admin access
 * @param sqlQuery The raw SQL string to execute
 * @returns Promise<SqlExecutionResult>
 */
export const executeAdminSQL = async (
    projectUrl: string,
    serviceRoleKey: string,
    sqlQuery: string
): Promise<SqlExecutionResult> => {
    try {
        // Ensure projectUrl doesn't have trailing slash
        const baseUrl = projectUrl.replace(/\/$/, '');

        // The endpoint as requested by the user
        const endpoint = `${baseUrl}/v1/query`;

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'x-client-info': 'nexus-builder-admin'
            },
            body: JSON.stringify({
                query: sqlQuery
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            let errorMessage = `HTTP Error ${response.status}: ${response.statusText}`;
            try {
                const errorJson = JSON.parse(errorText);
                if (errorJson.error) errorMessage = errorJson.error;
                if (errorJson.message) errorMessage = errorJson.message;
            } catch (e) {
                // If not JSON, use the raw text
                if (errorText) errorMessage = errorText;
            }
            return { success: false, error: errorMessage };
        }

        const data = await response.json();
        return { success: true, result: data };
    } catch (error: any) {
        return {
            success: false,
            error: error.message || 'Unknown error occurred while executing SQL'
        };
    }
};

/**
 * Verifies if the provided credentials are valid by running a simple query.
 */
/**
 * Verifies if the provided credentials are valid by making a lightweight request to the Supabase REST API.
 * We use the REST API root endpoint which should be accessible with a valid key.
 */
export const testSupabaseConnection = async (
    projectUrl: string,
    serviceRoleKey: string
): Promise<boolean> => {
    try {
        const baseUrl = projectUrl.replace(/\/$/, '');
        // The REST API root usually returns the OpenAPI spec or a 200 OK.
        // We just want to check if the Key is accepted, not rejected (401/403).
        const endpoint = `${baseUrl}/rest/v1/`;

        const response = await fetch(endpoint, {
            method: 'GET',
            headers: {
                'apikey': serviceRoleKey,
                'Authorization': `Bearer ${serviceRoleKey}`
            }
        });

        // 200 means OK.
        // 404 might mean no tables yet, but connected.
        // 401/403 clearly means bad key.
        return response.ok;
    } catch (e) {
        console.error("Connection test failed:", e);
        return false;
    }
};
