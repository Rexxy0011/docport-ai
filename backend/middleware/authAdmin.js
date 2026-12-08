import { createRoleAuthMiddleware } from "./authFirebase.js";

const authAdmin = createRoleAuthMiddleware("admin");

export default authAdmin;
