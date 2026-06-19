import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import connectDb from './configs/db.js';
import { clerkMiddleware } from '@clerk/express';
import { serve } from "inngest/express";
import { inngest, functions } from "./inngest/index.js"

const app = express();
const PORT = 3000;

app.use(express.json())
app.use(cors())
app.use(clerkMiddleware())

await connectDb();
app.get('/' , (req , res) => res.send('Server is live'));

app.use("/api/inngest", serve({ client: inngest, functions }));

app.listen(PORT , ()=> console.log(`Server is listening on port ${PORT}`));