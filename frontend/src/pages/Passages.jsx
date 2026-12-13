import React, { useState } from "react";
import PassageHeader from "../components/PassagesComponents/PassageHeader";
import MessageAlert from "../components/PassagesComponents/MessageAlert";
import PassageForm from "../components/PassagesComponents/PassageForm";
import MySubmissions from "../components/PassagesComponents/MySubmissions";

const Passages = () => {
  const [formData, setFormData] = useState({
    subject: "",
    audioFile: null,
    recorderBy: "",
    answer: "",
  });

  const [message, setMessage] = useState("");
  // Bumped after each upload so "My submitted audio" reloads
  const [refreshKey, setRefreshKey] = useState(0);

  const handleChange = (e) => {
    const { name, value, files } = e.target;

    if (name === "audioFile") {
      setFormData((prevData) => ({
        ...prevData,
        audioFile: files[0],
      }));
    } else {
      setFormData((prevData) => ({
        ...prevData,
        [name]: value,
      }));
    }
  };

  const handleSubmit = (e) => {
    // Reset form after successful submission
    setFormData({
      subject: "",
      audioFile: null,
      recorderBy: "",
      answer: "",
    });
    setMessage("Audio submitted successfully!");
    setRefreshKey((k) => k + 1);
  };

  const handleError = (errorMessage) => {
    setMessage(errorMessage);
  };

  return (
    <div className="min-h-screen bg-gray-100 py-7 px-4 flex flex-col items-center gap-6">
      <div className="bg-white p-6 rounded-lg shadow-md w-full max-w-xl">
        <PassageHeader />
        <MessageAlert message={message} />
        <PassageForm 
          formData={formData} 
          handleChange={handleChange} 
          handleSubmit={handleSubmit}
          handleError={handleError}
        />
      </div>

      <div className="bg-white p-6 rounded-lg shadow-md w-full max-w-5xl">
        <MySubmissions refreshKey={refreshKey} />
      </div>
    </div>
  );
};

export default Passages;