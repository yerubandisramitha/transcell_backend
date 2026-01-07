import { Router } from "express";
import Handler from "./handler";
import { authentication } from "@transcell-backend/shared-utils";

const router = Router();
const handler = new Handler();

// CRUD routes - All protected by authentication middleware
router.post("/", authentication, handler.create);
router.get("/", authentication, handler.list);
router.get("/:id", authentication, handler.get);
router.get("/code/:code", authentication, handler.getByCode);
router.put("/:id", authentication, handler.update);
router.put("/", authentication, handler.upsert);
router.delete("/:id", authentication, handler.delete);

// Activation route - Deactivates all other providers when activating one
router.post("/:id/activation", authentication, handler.activation);

export default router;
