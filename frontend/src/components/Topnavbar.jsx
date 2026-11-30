import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import {Link, useNavigate} from "react-router";

import "../styling/Topnavbar.css";

import Login from "./Login";
import Register from "./Register";

const Topnavbar = () => {
  const navigate = useNavigate();

  const [accountModal, setAccountModal] =
    useState(null);

  const {
    user,
    isAuthenticated,
    isAuthChecked,
  } = useSelector((state) => state.auth);

  const closeAccountModal = () => {
    setAccountModal(null);
  };

  /*
   * Close login/register automatically
   * after successful authentication.
   */
  useEffect(() => {
    if (isAuthenticated) {
      closeAccountModal();
    }
  }, [isAuthenticated]);

  const handleAccountClick = () => {
    if (isAuthenticated) {
      navigate("/");
      return;
    }

    setAccountModal("login");
  };

  return (
    <>
      <nav>
        <div className="topnavbar">
          <div className="topnavbar-left">
            <div className="cursor">
              Become A Seller
            </div>

            <div>|</div>

            <div className="cursor">
              <Link
                className="about-link"
                to="/about"
              >
                About Us
              </Link>
            </div>

            {!isAuthenticated && (
              <>
                <div>|</div>

                <div className="cursor">
                  <button
                    type="button"
                    className="open-login-button"
                    onClick={() =>
                      setAccountModal("register")
                    }
                    aria-haspopup="dialog"
                    aria-expanded={
                      accountModal === "register"
                    }
                  >
                    Join Us
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="topnavbar-right">
            <div className="cursor">
              {!isAuthChecked ? (
                <span className="account-checking">
                  Checking...
                </span>
              ) : (
                <button
                  type="button"
                  className="open-login-button"
                  onClick={handleAccountClick}
                  aria-haspopup={
                    !isAuthenticated
                      ? "dialog"
                      : undefined
                  }
                  aria-expanded={
                    !isAuthenticated &&
                    accountModal === "login"
                  }
                >
                  {isAuthenticated && user
                    ? `Hi, ${
                        user.userName ||
                        user.name ||
                        "User"
                      }`
                    : "Sign In"}
                </button>
              )}
            </div>

            <div>|</div>

            <div className="cursor">
              Transparency
            </div>
          </div>
        </div>
      </nav>

      {!isAuthenticated && (
        <>
          <Login
            isOpen={accountModal === "login"}
            onClose={closeAccountModal}
            onRegister={() =>
              setAccountModal("register")
            }
          />

          <Register
            isOpen={accountModal === "register"}
            onClose={closeAccountModal}
            onLogin={() =>
              setAccountModal("login")
            }
          />
        </>
      )}
    </>
  );
};

export default Topnavbar;