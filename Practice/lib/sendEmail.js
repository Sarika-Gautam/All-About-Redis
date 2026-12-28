const sendEmail = async (email)=>{
    await new Promise((resolve)=>{
        setTimeout(resolve,8000)
    })
    console.log("task completed")
}

export default sendEmail