import express from "express";
import { retryRazorpayOrder, razorpayWebhooks } from "../controllers/paymentController.js"; 

const paymentRouter = express.Router();

// Retry payments
paymentRouter.post('/retry-order', retryRazorpayOrder);

// Route for receiving success pings
paymentRouter.post('/webhook', razorpayWebhooks);

export default paymentRouter;