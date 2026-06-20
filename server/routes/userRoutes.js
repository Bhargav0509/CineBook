import express from "express";
import { getFavourites, getUserBookings, updateFavourites } from "../controllers/userController.js";

const userRouter = express.Router();

userRouter.get('/bookings' , getUserBookings)
userRouter.post('/update-favourite' , updateFavourites)
userRouter.get('/favourites' , getFavourites)


export default userRouter