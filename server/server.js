import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import connectDb from './configs/db.js';
import { clerkMiddleware } from '@clerk/express';
import { serve } from "inngest/express";
import { inngest, functions } from "./inngest/index.js"
import showRouter from './routes/showRoutes.js';
import bookingRouter from './routes/bookingRoutes.js';
import adminRouter from './routes/adminRoutes.js';
import userRouter from './routes/userRoutes.js';
import { razorpayWebhooks } from './controllers/paymentController.js';
import paymentRouter from './routes/paymentRoutes.js';

const app = express();
const PORT = 3000;

app.use(express.json())
app.use(cors())
app.use(clerkMiddleware())

await connectDb();


//API
app.get('/' , (req , res) => res.send('Server is live'))
app.use("/api/inngest", serve({ client: inngest, functions }))
app.use('/api/show' , showRouter)
app.use('/api/booking' , bookingRouter)
app.use('/api/admin' , adminRouter)
app.use('/api/user' , userRouter)
app.use('/api/payment', paymentRouter)

app.listen(PORT , ()=> console.log(`Server is listening on port ${PORT}`));