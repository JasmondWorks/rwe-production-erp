/**
 * The login form validates with the API's own request schema, so the client and
 * server agree on what a valid payload is.
 */
export { loginBody as loginSchema, type LoginBody as LoginFormInput } from '@erp/api/contracts';
