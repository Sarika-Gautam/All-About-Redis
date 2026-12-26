import express from "express"
import dotenv from "dotenv"
import connectDB from "./lib/db.js"
dotenv.config()

const port = process.env.PORT || 5000
const app = express()

app.get("/",(req,res)=>{
    return res.status(200).json({message:"hello from docker Next Phase"})
})

app.listen(port,()=>{
    connectDB()
    console.log(`Server started ${port}`)
})