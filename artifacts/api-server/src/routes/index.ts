import { Router, type IRouter } from "express";
import healthRouter from "./health";
import ideasRouter from "./ideas";
import dashboardRouter from "./dashboard";
import scrapeRouter from "./scrape-routes";
import statsRouter from "./stats";

const router: IRouter = Router();

router.use(healthRouter);
router.use(ideasRouter);
router.use(dashboardRouter);
router.use(scrapeRouter);
router.use(statsRouter);

export default router;
