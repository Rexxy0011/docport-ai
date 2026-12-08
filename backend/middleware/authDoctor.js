import { createRoleAuthMiddleware } from "./authFirebase.js";

const authDoctor = createRoleAuthMiddleware("doctor");

export default authDoctor;
