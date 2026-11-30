import React from 'react'
import "../styling/Announcement.css";

const Announcement = () => {
      // Description received from backend
  const description = "Lorem ipsum dolor sit amet consectetur adipisicing elit. Perferendis, tempore! Quam, veritatis! Aspernatur sint provident cumque sequi ";

  // Hide component if description is empty
  if (!description) return null;
  return (
    <>
      <div
        className="announcement"
        role="status"
        aria-label={description}
      >
        <p>
          {[0, 1].map((group) => (
            <span
              className="announcement-group"
              aria-hidden="true"
              key={group}
            >
              {[0, 1, 2].map((item) => (
                <span className="announcement-message" key={item}>
                  <span>{description}</span>
                  <span className="announcement-separator">✦</span>
                </span>
              ))}
            </span>
          ))}
        </p>
      </div>
    </>
  );
}

export default Announcement;