import express from 'express';

import roleRouter from './role/router';
import moduleRouter from './module/router';
import roleAssignModuleRouter from './role_assign_module/router';


const router = express.Router();
    
router.use('/role', roleRouter);
router.use('/module', moduleRouter);
router.use('/role_assign_module', roleAssignModuleRouter);


export default router;