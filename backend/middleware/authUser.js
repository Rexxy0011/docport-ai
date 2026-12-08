import { createRoleAuthMiddleware } from "./authFirebase.js";

const authUser = createRoleAuthMiddleware("patient");

export default authUser;
