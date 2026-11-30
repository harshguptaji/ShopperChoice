import React from 'react'
import {Mail} from "lucide-react";
import "../styling/Newsletter.css"

const Newsletter = () => {
  return (
    <section className='newsletter'>
        <div className='news-content'>
            <div> <Mail size={35} /> </div>
            <div>
                <div className='news-text'>Join Our Newsletter, Get 10% Off</div>
                <div className='news-text1'>Get all latest information on events, sales and offer</div>
            </div>
        </div>
        <div>
            <div>
                <input className='search-news' type="text" />
                <button className='button-news'>Submit</button>
            </div>
        </div>
    </section>
  )
}

export default Newsletter