import axios from "axios";
import Movie from "../models/Movie.js";
import Show from "../models/Show.js";
import { inngest } from "../inngest/index.js";
import axiosRetry from "axios-retry"

axiosRetry(axios, { 
    retries: 3, 
    retryDelay: axiosRetry.exponentialDelay,
    retryCondition: (error) => {
        // Retry on network errors like ECONNRESET
        return axiosRetry.isNetworkOrIdempotentRequestError(error); 
    }
})

//API to get now playing movies for TMDB
export const getNowPlayingMovies = async (req , res) =>{
    try{
        const {data} = await axios.get('https://api.themoviedb.org/3/movie/now_playing' , {
            headers : {Authorization : `Bearer ${process.env.TMDB_API_KEY}`}
        })

        const movies = data.results;
        res.json({success : true , movies : movies})
    }
    catch(err){
        console.log(err);
        res.json({success : false , message : err.message});
    }
}

//API to add new show to DB

export const addShow = async (req , res) => {
    try{
        const {movieId , showsInput , showPrice} = req.body

        let movie = await Movie.findById(movieId);

        if(!movie){
            const [movieDetailsResponse , movieCreditsResponse] = await Promise.all([
                axios.get(`https://api.themoviedb.org/3/movie/${movieId}`,
                        {headers : {Authorization : `Bearer ${process.env.TMDB_API_KEY}`}}
                ),
                
                axios.get(`https://api.themoviedb.org/3/movie/${movieId}/credits` , 
                    {headers : {Authorization : `Bearer ${process.env.TMDB_API_KEY}`}}
                )
            ])

            const movieDetailsData = movieDetailsResponse.data;
            const movieCreditsData = movieCreditsResponse.data;

            const movieDetails = {
                _id: movieId,
                title: movieDetailsData.title,
                overview: movieDetailsData.overview,
                poster_path: movieDetailsData.poster_path,
                backdrop_path: movieDetailsData.backdrop_path,
                genres: movieDetailsData.genres,
                casts: movieCreditsData.cast,
                release_date: movieDetailsData.release_date,
                original_language: movieDetailsData.original_language,
                tagline: movieDetailsData.tagline || "",
                vote_average: movieDetailsData.vote_average,
                runtime: movieDetailsData.runtime,
            };

            movie = await Movie.create(movieDetails)
        }

        const showsToCreate = [];

        showsInput.forEach((show) => {
            const showDate = show.date;

            show.time.forEach((time) => {
                const dateTimeString = `${showDate}T${time}`;

                showsToCreate.push({
                    movie: movieId,
                    showDateTime: new Date(dateTimeString),
                    showPrice,
                    occupiedSeats: {},
                });
            });
        });

        if(showsToCreate.length > 0){
            await Show.insertMany(showsToCreate)
        }

        //Send notification to users about the new show
        await inngest.send({
            name : 'app/show.added',
            data: { movieId: movie._id }
        })
        res.json({success : true , message : 'Show added successfully'});
    }
    catch(err){
        toast.error(err.message)
        res.json({success : false , message : err.message});
    }
}

//API to get all shows from database

export const getShows = async (req , res) => {
    try{
        const shows = await Show.find({showDateTime : {$gte : new Date()}}).populate('movie').sort({showDateTime : 1});

        const uniqueShows = new Set(shows.map(show => show.movie))

        res.json({success : true , shows : Array.from(uniqueShows)})
    }
    catch(err){
        console.log(err);
        res.json({success : false , message : err.message})
    }
}

//API to get a single show from db

export const getShow = async (req , res) => {
    try{
        const {movieId} = req.params
        //get all upcoming shows of the movie
        const shows = await Show.find({movie : movieId , showDateTime : {$gte : new Date()}})
        
        const movie = await Movie.findById(movieId);
        const dateTime = {};

        shows.forEach((show) => {
            const date = show.showDateTime.toISOString().split('T')[0]; //splits date and time by the char T and puts them in array
                                                                        //[date , time]
            if(!dateTime[date])
                dateTime[date] = []
            dateTime[date].push({time : show.showDateTime , showId : show._id});
        })
        res.json({success : true , movie , dateTime})
    }
    catch(err){
        console.log(err);
        res.json({success : false , message : err.message})
    }
}