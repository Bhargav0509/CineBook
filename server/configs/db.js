import mongoose, { mongo } from "mongoose";

const connectDb = async () => {
    try{
        mongoose.connection.on('connected' , ()=> console.log('Database connected'));
        await mongoose.connect(`${process.env.MONGODB_URI}/CineBook`)
    }
    catch(err){
        console.log(err.message);
    }
}

export default connectDb;