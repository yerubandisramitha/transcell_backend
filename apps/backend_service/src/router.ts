import express from 'express';

import lookupCodeRouter from './controllers/lookup_code/router';
import userRouter from './controllers/user/router';
import dashboardRouter from './controllers/dashboard/router';
import hospitalRouter from './controllers/hospital/router';
import salesExecutiveRouter from './controllers/sales_executive/router';
import inventoryRouter from './controllers/inventory/router';
import payoutRouter from './controllers/payout/router';
import accessModuleRouter from './controllers/access_module/router';
import NotificationHistoryRouter from './controllers/notification_history/router';
import NotificationTemplateRouter from './controllers/notification_template/router';
import csvRouter from './controllers/csv/router';
import userServerSettingsRouter from './controllers/user_server_settings/router';
import paymentTypeRouter from  './controllers/payment_type/router';
import territoryManagerRouter from './controllers/territory_manager/router';

const router = express.Router();

router.use('/lookup_code', lookupCodeRouter);
router.use('/user', userRouter);
router.use('/dashboard',dashboardRouter)
router.use('/hospital', hospitalRouter);
router.use('/sales_executive', salesExecutiveRouter);
router.use('/inventory', inventoryRouter);
router.use('/payout', payoutRouter);
router.use('/access_module', accessModuleRouter);
router.use('/notification_history', NotificationHistoryRouter);
router.use('/notification_template', NotificationTemplateRouter);
router.use('/csv', csvRouter);
router.use('/user_server_settings', userServerSettingsRouter);
router.use('/payment_type', paymentTypeRouter);
router.use('/territory_manager', territoryManagerRouter);


export default router;