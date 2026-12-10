import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { assets, dummyDateTimeData, dummyShowsData } from '../assets/assets';
import Loading from '../components/Loading';
import { ArrowRightIcon, ClockIcon } from 'lucide-react';
import isoTimeFormat from '../lib/isoTimeFormat';
import BlurCircle from '../components/BlurCircle';
import toast from 'react-hot-toast';
import { useAppContext } from '../context/AppContext';

const SeatLayout = () => {

  const groupRows = [
    ["A", "B"],
    ["C", "D"],
    ["E", "F"],
    ["G", "H"],
    ["I", "J"]
  ];

  const {id , date} = useParams();
  const [selectedSeats , setSelectedSeats] = useState([]);
  const [selectedTime , setSelectedTime] = useState(null);
  const [show , setShow] = useState(null);
  const [occupiedSeats , setOccupiedSeats] = useState([])

  const navigate = useNavigate();

  const {axios , getToken , user} = useAppContext()

  const getShow = async () =>{
    try{
      const {data} = await axios.get(`/api/show/${id}`)
      if(data.success){
        setShow(data)
      }
    }
    catch(err){
      console.log(err.message)
    }
  }

  const getOccupiedSeats = async () =>{
    try{
      const {data} = await axios.get(`/api/booking/seats/${selectedTime.showId}`)
      if(data.success){
        setOccupiedSeats(data.occupiedSeats)
      }
      else{
        toast.error(data.message)
      }
    }
    catch(err){
      console.log(err.message)
    }
  }

  const handleSeatClick = (seatId) =>{
    if(!selectedTime)
      return toast('Please select time first before booking any seat')
    if(!selectedSeats.includes(seatId) && selectedSeats.length > 4)
      return toast('You can only select 5 seats at a time')
    if(occupiedSeats.includes(seatId)){
      return toast('This seat is already booked')
    }
    
    setSelectedSeats(prev => prev.includes(seatId) ? prev.filter(seat => seat !== seatId) : [...prev , seatId])
  }

  const renderSeats = (row , count = 9) =>(
    <div key={row} className="flex gap-2 mt-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {Array.from({ length: count }, (_, i) => {
          const seatId = `${row}${i + 1}`;

          return (
            <button
              key={seatId} onClick={() => handleSeatClick(seatId)} className={`h-8 w-8 rounded border border-primary/60 cursor-pointer ${
                selectedSeats.includes(seatId) &&
                "bg-primary text-white"} ${occupiedSeats.includes(seatId) && 'opacity-50'}`}
            >
              {seatId}
            </button>
          );
        })}
      </div>
    </div>
  )

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  const bookTickets = async() =>{
    try{
      if(!user)  return toast.error('Please login to proceed')

      if(!selectedTime || !selectedSeats.length)  return toast.error('Please select time and seat')

      const {data} = await axios.post('/api/booking/create' , {showId : selectedTime.showId , selectedSeats} ,
        {headers : {Authorization : `Bearer ${await getToken()}`}})

      if(data.success){
        const res = await loadRazorpayScript();
        
        if (!res) {
          return toast.error("Razorpay SDK failed to load. Are you online?");
        }
        const options = {
          key: import.meta.env.VITE_RAZORPAY_KEY_ID, // Ensure this is in your frontend .env
          amount: data.order.amount,
          currency: data.order.currency,
          name: "CineBook", 
          description: "Movie Ticket Booking",
          order_id: data.order.id, 
          prefill: {
            contact: "9707115023", // Dummy phone number
            email: "gnath4243@gmail.com", // Dummy email
          },
          handler: function (response) {
            // This runs when payment is successful
            toast.success("Payment Successful!");
            navigate('/loading/my-bookings'); 
          },
          theme: {
            color: "#e11d48", // Matches your primary Tailwind color
          },
        };

        const paymentObject = new window.Razorpay(options);
        paymentObject.open();
      }
      else{
        toast.error(data.message)
      }
    }
    catch(err){
      toast.error(err.response?.data?.message || err.message)
      if (err.response?.status === 409) {
        setSelectedSeats([])
        await getOccupiedSeats()
      }
    }
  }

  useEffect(()=>{
    getShow()
  } , [])


  useEffect(()=>{
    if(selectedTime){
      getOccupiedSeats()
    }
  } , [selectedTime])

  return show ? (
    <div className='flex flex-col md:flex-row px-6 md:px-16 lg:px-40 py-30 md:pt-50'>
      {/* Available Timings */}
      <div className='w-60 bg-primary/10 border border-primary/20 rounded-lg py-10 h-max md:sticky md:top-30'>
        <p className='text-lg font-semibold px-6'>Available Timings</p>
        <div className='mt-5 space-y-1'>
          {show.dateTime[date].map((item) => (
            <div key = {item.time} onClick ={()=>setSelectedTime(item)} className={`flex items-center gap-2 px-6 py-2 w-max rounded-r-md cursor-pointer transition ${selectedTime?.time === item.time ? "bg-primary text-white" : "hover:bg-primary/20"}`}>
              <ClockIcon className='w-4 h-4'/>
              <p className='text-sm'>{isoTimeFormat(item.time)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Available Seats */}
      <div className='relative flex-1 flex flex-col items-center max-md:mt-16'>
        <BlurCircle top="-100px" left="-100px"/>
        <BlurCircle bottom="0" right="0"/>

        <h1 className='text-2xl font-semibold mb-4'>Select your seat</h1>
        <img src = {assets.screenImage} alt='screen'/>
        <p className='text-gray-400 text-sm mb-6'>SCREEN SIDE</p>

        <div className='flex flex-col items-center mt-10 text-xs text-gray-300'>
          <div className='grid grid-cols-2 md:grid-cols-1 gap-8 md:gap-2 mb-6'>
            {groupRows[0].map(row => renderSeats(row))}
          </div>

          <div className='grid grid-cols-2 gap-11'>
            {groupRows.slice(1).map((group, idx) => (
              <div key={idx}>
                {group.map(row => renderSeats(row))}
              </div>
            ))}
          </div>

        </div>
        <button
          onClick={bookTickets}
          className='flex items-center gap-1 mt-20 px-10 py-3 text-sm bg-primary hover:bg-primary-dull transition rounded-full font-medium cursor-pointer active:scale-95'
        >
          Proceed to Checkout

          <ArrowRightIcon
            strokeWidth={3}
            className='w-4 h-4'
          />
        </button>
      </div>
    </div>
  ) : (
    <Loading/>
  )
}

export default SeatLayout
