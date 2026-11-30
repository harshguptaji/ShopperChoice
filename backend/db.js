import mongoose from "mongoose";


export const connect_db = async () => {
    try {
        const uri = process.env.MONGO_URI;
        if(!uri){
            console.log("MONGO_URI ERROR")
        }
        await mongoose.connect(uri);
        console.log("Database is connected");
    } catch (error) {
        console.log(`Database Connection Error - ${error}`);
    }
};