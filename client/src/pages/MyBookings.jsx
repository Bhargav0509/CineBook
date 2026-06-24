import React, { useEffect, useState } from 'react'
import { dummyBookingData } from '../assets/assets'
import Loading from '../components/Loading'
import BlurCircle from '../components/BlurCircle'
import isoTimeFormat from '../lib/isoTimeFormat'
import { dateFormat } from '../lib/dateFormat'
import { useAppContext } from '../context/AppContext'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'

const MyBooking = () => {
  const currency = import.meta.env.VITE_CURRENCY

  const {axios , getToken , user , image_base_url} = useAppContext()

  const [bookings , setBookings] = useState([])
  const [isLoading , setIsLoading] = useState(true)

  const getMyBookings = async ()=>{
    try{
      const {data} = await axios.get('/api/user/bookings' , {headers : 
        {Authorization : `Bearer ${await getToken()}`}})

        if(data.success){
          setBookings(data.bookings)
        }
    }
    catch(err){
      console.error(err.message)
    }

    setIsLoading(false)
  }

  useEffect(()=>{
    if(user){
      getMyBookings()
    }
  } , [user])

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script")
      script.src = "https://checkout.razorpay.com/v1/checkout.js"
      
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
      
      document.body.appendChild(script)
    })
  }

  const handleRetryPayment = async (booking) => {
    try {
      toast.loading("Loading payment gateway...");
      
      // DYNAMICALLY LOAD THE SCRIPT HERE
      const isLoaded = await loadRazorpayScript();
      
      if (!isLoaded) {
          toast.dismiss();
          return toast.error("Razorpay SDK failed to load. Check your connection.");
      }

      // NOW CALL YOUR BACKEND
      const { data } = await axios.post('/api/payment/retry-order', {
          amount: booking.amount,
          receipt: booking._id 
      }, { headers: { Authorization: `Bearer ${await getToken()}` } });

      toast.dismiss();

      if (!data.success) {
          return toast.error(data.message || "Could not generate order");
      }

      // OPEN THE POPUP (window.Razorpay will now safely exist!)
      openRazorpayPopup(data.order);

    }
    catch (error){
      toast.dismiss();
      console.error("THE REAL ERROR IS:", error);
      toast.error("Failed to load payment gateway");
    }
  }

  const openRazorpayPopup = (order) => {
    const options = {
      key: import.meta.env.VITE_RAZORPAY_KEY_ID,
      amount: order.amount,
      currency: order.currency,
      name: "QuickShow",
      order_id: order.id, 
      prefill: {
          contact: "9999999999",
          email: user.emailAddresses?.[0]?.emailAddress || "test@example.com",
      },
      handler: async function () {
        toast.success("Payment Successful!")
        setIsLoading(true)
        await getMyBookings()
      },
      theme: { color: "#F84565" }
    }

    const rzp = new window.Razorpay(options);
    rzp.open();
  }



  return !isLoading? (
    <div className='relative px-6 md:px-16 lg:px-40 pt-30 md:pt-40 min-h-[80vh]'>
      <BlurCircle top='100px' left='100px'/>
      <div>
        <BlurCircle bottom='0px' left='600px'/>
      </div>
      <h1 className='text-lg font-semibold mb-4'>My Bookings</h1>

      {bookings.map((item , index)=>(
        <div key={index} className='flex flex-col md:flex-row justify-between
        bg-primary/8 border border-primary/20
        rounded-lg mt-4 p-2 max-w-3xl'>
          <div className='flex flex-col md:flex-row'>
            <img
              src={image_base_url + item.show.movie.poster_path}
              alt=""
              className='md:max-w-45 aspect-video h-auto object-cover object-bottom rounded'
            />

            <div className='flex flex-col p-4'>

              <p className='text-lg font-semibold'>{item.show.movie.title}</p>

              <p className='text-gray-400 text-sm'>{isoTimeFormat(item.show.movie.runtime)}</p>

              <p className='text-gray-400 text-sm mt-auto'>{dateFormat(item.show.showDateTime)}</p>

            </div>

          </div>

          <div className='flex flex-col md:items-end md:text-right justify-between p-4'>

            <div className='flex items-center gap-4'>
              <p className='text-2xl font-semibold mb-3'>{currency}{item.amount}</p>

              {!item.isPaid && (
                <button 
                  onClick={() => handleRetryPayment(item)} 
                  className='bg-primary px-4 py-1.5 mb-3 text-sm rounded-full font-medium cursor-pointer border-none outline-none'
                >
                  Pay Now
                </button>
              )}
            </div>

            <div className='text-sm'>
              <p>
                <span className='text-gray-400'>Total Tickets:</span>{' '}
                {item.bookedSeats.length}
              </p>

              <p>
                <span className='text-gray-400'>Seat Number:</span>{' '}
                {item.bookedSeats.join(', ')}
              </p>
            </div>

          </div>

        </div>
      ))}
    </div>
  ) : (
    <Loading/>
  )
}

export default MyBooking
