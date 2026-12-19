const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:5000/api";


// =========================================================
// AUTH
// =========================================================

export async function login(email, password) {
  const response = await fetch(
    `${API_URL}/auth/login`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        email,
        password,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Giriş yapılamadı"
    );
  }

  return data;
}


export async function googleLogin(credential) {
  const response = await fetch(
    `${API_URL}/auth/google`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        credential,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Google ile giriş yapılamadı"
    );
  }

  return data;
}


export async function getCurrentUser(token) {
  if (
    !token ||
    token === "null" ||
    token === "undefined" ||
    token.trim() === ""
  ) {
    throw new Error(
      "Geçerli oturum bulunamadı"
    );
  }

  const response = await fetch(
    `${API_URL}/auth/me`,
    {
      method: "GET",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Oturum doğrulanamadı"
    );
  }

  /*
   * Backend bazen kullanıcıyı doğrudan,
   * bazen { user: {...} } şeklinde döndürebilir.
   * Dashboard'un her iki durumda da doğru
   * kullanıcı adını kullanabilmesi için
   * kullanıcı nesnesini normalize ediyoruz.
   */

  const currentUser =
    data.user || data;

  return {
    ...currentUser,

    name:
      currentUser.name ||
      currentUser.full_name ||
      currentUser.username ||
      "Kullanıcı",
  };
}


export async function register(
  name,
  email,
  password
) {
  const response = await fetch(
    `${API_URL}/auth/register`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify({
        name,
        email,
        password,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kayıt oluşturulamadı"
    );
  }

  return data;
}


export async function verifyEmail(
  email,
  code
) {
  const response = await fetch(
    `${API_URL}/auth/verify-email`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify({
        email,
        code,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "E-posta doğrulanamadı"
    );
  }

  return data;
}


export async function resendVerification(
  email
) {
  const response = await fetch(
    `${API_URL}/auth/resend-verification`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify({
        email,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Doğrulama kodu gönderilemedi"
    );
  }

  return data;
}


export async function forgotPassword(
  email
) {
  const response = await fetch(
    `${API_URL}/auth/forgot-password`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify({
        email,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Şifre sıfırlama kodu gönderilemedi"
    );
  }

  return data;
}


export async function resetPassword(
  email,
  code,
  newPassword
) {
  const response = await fetch(
    `${API_URL}/auth/reset-password`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",
      },

      body: JSON.stringify({
        email,
        code,
        new_password: newPassword,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Şifre sıfırlanamadı"
    );
  }

  return data;
}


export async function updateName(
  token,
  name
) {
  const response = await fetch(
    `${API_URL}/auth/update-name`,
    {
      method: "PUT",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body: JSON.stringify({
        name,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Ad soyad güncellenemedi"
    );
  }

  return data;
}


export async function changeEmail(
  token,
  newEmail,
  currentPassword
) {
  const response = await fetch(
    `${API_URL}/auth/change-email`,
    {
      method: "PUT",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body: JSON.stringify({
        new_email: newEmail,
        current_password: currentPassword,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "E-posta güncellenemedi"
    );
  }

  return data;
}


export async function changePassword(
  token,
  currentPassword,
  newPassword
) {
  const response = await fetch(
    `${API_URL}/auth/change-password`,
    {
      method: "PUT",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Şifre güncellenemedi"
    );
  }

  return data;
}


// =========================================================
// APARTMENTS
// =========================================================

export async function getApartments(
  token
) {
  const response = await fetch(
    `${API_URL}/apartments`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Apartmanlar alınamadı"
    );
  }

  return data;
}


export async function createApartment(
  token,
  apartment
) {
  const response = await fetch(
    `${API_URL}/apartments`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(apartment),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Apartman oluşturulamadı"
    );
  }

  return data;
}


export async function updateApartment(
  token,
  apartmentId,
  apartmentData
) {
  const response =
    await fetch(
      `${API_URL}/apartments/${apartmentId}`,
      {
        method: "PUT",

        headers: {
          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },

        body:
          JSON.stringify(
            apartmentData
          ),
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Apartman bilgileri güncellenemedi"
    );
  }

  return data;
}


// =========================================================
// UNITS
// =========================================================

export async function getUnits(
  token,
  apartmentId
) {
  const response = await fetch(
    `${API_URL}/units/apartment/${apartmentId}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Daireler alınamadı"
    );
  }

  return data;
}


export async function createUnit(
  token,
  unit
) {
  const response = await fetch(
    `${API_URL}/units`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(unit),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Daire oluşturulamadı"
    );
  }

  return data;
}


export async function updateUnit(
  token,
  unitId,
  unit
) {
  const response = await fetch(
    `${API_URL}/units/${unitId}`,
    {
      method: "PUT",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(unit),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Daire güncellenemedi"
    );
  }

  return data;
}


export async function deleteUnit(
  token,
  unitId
) {
  const response = await fetch(
    `${API_URL}/units/${unitId}`,
    {
      method: "DELETE",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Daire silinemedi"
    );
  }

  return data;
}


// =========================================================
// PEOPLE
// =========================================================

export async function getPeople(
  token,
  apartmentId
) {
  const response = await fetch(
    `${API_URL}/people/apartment/${apartmentId}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kişiler alınamadı"
    );
  }

  return data;
}


export async function createPerson(
  token,
  person
) {
  const response = await fetch(
    `${API_URL}/people`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(person),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kişi eklenemedi"
    );
  }

  return data;
}


export async function updatePerson(
  token,
  relationId,
  person
) {
  const response = await fetch(
    `${API_URL}/people/${relationId}`,
    {
      method: "PUT",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(person),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kişi güncellenemedi"
    );
  }

  return data;
}


export async function deletePerson(
  token,
  relationId
) {
  const response = await fetch(
    `${API_URL}/people/${relationId}`,
    {
      method: "DELETE",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kişi silinemedi"
    );
  }

  return data;
}


// =========================================================
// DUES
// =========================================================

export async function getDues(
  token,
  apartmentId,
  year,
  month
) {
  const params =
    new URLSearchParams();

  if (year) {
    params.set(
      "year",
      year
    );
  }

  if (month) {
    params.set(
      "month",
      month
    );
  }

  const response = await fetch(
    `${API_URL}/dues/apartment/${apartmentId}?${params.toString()}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Aidatlar alınamadı"
    );
  }

  return data;
}


export async function generateDues(
  token,
  apartmentId,
  year,
  month
) {
  const response = await fetch(
    `${API_URL}/dues/generate`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body: JSON.stringify({
        apartment_id:
          apartmentId,

        year,
        month,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Aidatlar oluşturulamadı"
    );
  }

  return data;
}


export async function addExtraDue(
  token,
  {
    unit_id,
    year,
    month,
    amount,
  }
) {
  const response = await fetch(
    `${API_URL}/dues/extra`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body: JSON.stringify({
        unit_id,
        year,
        month,
        amount,
      }),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Ek aidat eklenemedi"
    );
  }

  return data;
}


// =========================================================
// PAYMENTS
// =========================================================

export async function getDuePayments(
  token,
  dueId
) {
  const response = await fetch(
    `${API_URL}/payments/due/${dueId}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Ödemeler alınamadı"
    );
  }

  return data;
}


export async function createPayment(
  token,
  payment
) {
  const response = await fetch(
    `${API_URL}/payments`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(payment),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Ödeme kaydedilemedi"
    );
  }

  return data;
}


export async function deletePayment(
  token,
  paymentId
) {
  const response = await fetch(
    `${API_URL}/payments/${paymentId}`,
    {
      method: "DELETE",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Ödeme silinemedi"
    );
  }

  return data;
}


export async function getPayments(
  token,
  apartmentId,
  year,
  month
) {
  const params =
    new URLSearchParams();

  if (year) {
    params.append(
      "year",
      year
    );
  }

  if (month) {
    params.append(
      "month",
      month
    );
  }

  const response = await fetch(
    `${API_URL}/payments/apartment/${apartmentId}?${params.toString()}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Ödemeler alınamadı"
    );
  }

  return data;
}


export async function getApartmentDebtPayments(
  token,
  apartmentId,
  year,
  month
) {
  const params =
    new URLSearchParams();

  if (year) {
    params.append(
      "year",
      year
    );
  }

  if (month) {
    params.append(
      "month",
      month
    );
  }

  const response = await fetch(
    `${API_URL}/previous-period-debts/payments/apartment/${apartmentId}?${params.toString()}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Önceki dönem borç ödemeleri alınamadı"
    );
  }

  return data;
}


export async function getYearlyPaymentReport(
  token,
  apartmentId,
  year
) {
  const response = await fetch(
    `${API_URL}/payments/yearly-report/${apartmentId}?year=${year}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Yıllık ödeme raporu alınamadı"
    );
  }

  return data;
}


// =========================================================
// İŞLETME DEFTERİ / TRANSACTIONS
// =========================================================

export async function getTransactions(
  token,
  apartmentId,
  year,
  month,
  type = ""
) {
  const params =
    new URLSearchParams();

  if (year) {
    params.append(
      "year",
      year
    );
  }

  if (month) {
    params.append(
      "month",
      month
    );
  }

  if (type) {
    params.append(
      "type",
      type
    );
  }

  const response = await fetch(
    `${API_URL}/transactions/apartment/${apartmentId}?${params.toString()}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Gelir/Gider kayıtları alınamadı"
    );
  }

  return data;
}


export async function createTransaction(
  token,
  transaction
) {
  const response = await fetch(
    `${API_URL}/transactions`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(
          transaction
        ),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kayıt oluşturulamadı"
    );
  }

  return data;
}


export async function updateTransaction(
  token,
  transactionId,
  transaction
) {
  const response = await fetch(
    `${API_URL}/transactions/${transactionId}`,
    {
      method: "PUT",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(
          transaction
        ),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kayıt güncellenemedi"
    );
  }

  return data;
}


export async function deleteTransaction(
  token,
  transactionId
) {
  const response = await fetch(
    `${API_URL}/transactions/${transactionId}`,
    {
      method: "DELETE",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kayıt silinemedi"
    );
  }

  return data;
}


export async function getFinancialSummary(
  token,
  apartmentId,
  year,
  month
) {
  const params =
    new URLSearchParams();

  params.append(
    "year",
    year
  );

  params.append(
    "month",
    month
  );

  const response = await fetch(
    `${API_URL}/transactions/summary/${apartmentId}?${params.toString()}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Finansal özet alınamadı"
    );
  }

  return data;
}


// =========================================================
// CASH
// =========================================================

export async function getCash(
  token,
  apartmentId,
  year,
  month
) {
  const params =
    new URLSearchParams();

  params.append(
    "year",
    year
  );

  params.append(
    "month",
    month
  );

  const response = await fetch(
    `${API_URL}/cash/apartment/${apartmentId}?${params.toString()}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kasa bilgileri alınamadı"
    );
  }

  return data;
}


// =========================================================
// DECISIONS
// =========================================================

export async function getDecisions(
  token,
  apartmentId,
  year,
  search = ""
) {
  const params =
    new URLSearchParams();

  if (year) {
    params.append(
      "year",
      year
    );
  }

  if (search) {
    params.append(
      "search",
      search
    );
  }

  const response =
    await fetch(
      `${API_URL}/decisions/apartment/${apartmentId}?${params.toString()}`,
      {
        headers: {
          Authorization:
            `Bearer ${token}`,
        },
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Kararlar alınamadı"
    );
  }

  return data;
}


export async function createDecision(
  token,
  decision
) {
  const response =
    await fetch(
      `${API_URL}/decisions`,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },

        body:
          JSON.stringify(
            decision
          ),
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Karar oluşturulamadı"
    );
  }

  return data;
}


export async function updateDecision(
  token,
  decisionId,
  decision
) {
  const response =
    await fetch(
      `${API_URL}/decisions/${decisionId}`,
      {
        method: "PUT",

        headers: {
          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },

        body:
          JSON.stringify(
            decision
          ),
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Karar güncellenemedi"
    );
  }

  return data;
}


export async function deleteDecision(
  token,
  decisionId
) {
  const response =
    await fetch(
      `${API_URL}/decisions/${decisionId}`,
      {
        method: "DELETE",

        headers: {
          Authorization:
            `Bearer ${token}`,
        },
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Karar silinemedi"
    );
  }

  return data;
}


// =========================================================
// MEETINGS
// =========================================================

export async function getMeetings(
  token,
  apartmentId,
  year,
  search = "",
  status = ""
) {
  const params =
    new URLSearchParams();

  if (year) {
    params.append(
      "year",
      year
    );
  }

  if (search) {
    params.append(
      "search",
      search
    );
  }

  if (status) {
    params.append(
      "status",
      status
    );
  }

  const response =
    await fetch(
      `${API_URL}/meetings/apartment/${apartmentId}?${params.toString()}`,
      {
        headers: {
          Authorization:
            `Bearer ${token}`,
        },
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Toplantılar alınamadı"
    );
  }

  return data;
}


export async function createMeeting(
  token,
  meeting
) {
  const response =
    await fetch(
      `${API_URL}/meetings`,
      {
        method: "POST",

        headers: {
          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },

        body:
          JSON.stringify(
            meeting
          ),
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Toplantı oluşturulamadı"
    );
  }

  return data;
}


export async function updateMeeting(
  token,
  meetingId,
  meeting
) {
  const response =
    await fetch(
      `${API_URL}/meetings/${meetingId}`,
      {
        method: "PUT",

        headers: {
          "Content-Type":
            "application/json",

          Authorization:
            `Bearer ${token}`,
        },

        body:
          JSON.stringify(
            meeting
          ),
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Toplantı güncellenemedi"
    );
  }

  return data;
}


export async function deleteMeeting(
  token,
  meetingId
) {
  const response =
    await fetch(
      `${API_URL}/meetings/${meetingId}`,
      {
        method: "DELETE",

        headers: {
          Authorization:
            `Bearer ${token}`,
        },
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Toplantı silinemedi"
    );
  }

  return data;
}


// =========================================================
// ÖNCEKİ DÖNEM BORÇLARI
// =========================================================

export async function getPreviousPeriodDebts(
  token,
  apartmentId
) {
  const response = await fetch(
    `${API_URL}/previous-period-debts/apartment/${apartmentId}`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Önceki dönem borçları alınamadı"
    );
  }

  return data;
}


export async function createPreviousPeriodDebt(
  token,
  debt
) {
  const response = await fetch(
    `${API_URL}/previous-period-debts`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(debt),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Önceki dönem borcu eklenemedi"
    );
  }

  return data;
}


export async function updatePreviousPeriodDebt(
  token,
  debtId,
  debt
) {
  const response = await fetch(
    `${API_URL}/previous-period-debts/${debtId}`,
    {
      method: "PUT",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(debt),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Önceki dönem borcu güncellenemedi"
    );
  }

  return data;
}


export async function deletePreviousPeriodDebt(
  token,
  debtId
) {
  const response = await fetch(
    `${API_URL}/previous-period-debts/${debtId}`,
    {
      method: "DELETE",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Önceki dönem borcu silinemedi"
    );
  }

  return data;
}


export async function getPreviousPeriodDebtPayments(
  token,
  debtId
) {
  const response = await fetch(
    `${API_URL}/previous-period-debts/${debtId}/payments`,
    {
      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Önceki dönem borcu ödemeleri alınamadı"
    );
  }

  return data;
}


export async function createPreviousPeriodDebtPayment(
  token,
  debtId,
  payment
) {
  const response = await fetch(
    `${API_URL}/previous-period-debts/${debtId}/payments`,
    {
      method: "POST",

      headers: {
        "Content-Type":
          "application/json",

        Authorization:
          `Bearer ${token}`,
      },

      body:
        JSON.stringify(payment),
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Önceki dönem borcu ödemesi kaydedilemedi"
    );
  }

  return data;
}


export async function deletePreviousPeriodDebtPayment(
  token,
  paymentId
) {
  const response = await fetch(
    `${API_URL}/previous-period-debts/payments/${paymentId}`,
    {
      method: "DELETE",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Önceki dönem borcu ödemesi silinemedi"
    );
  }

  return data;
}


export async function cleanupOrphanedDebtTransactions(
  token
) {
  const response = await fetch(
    `${API_URL}/previous-period-debts/cleanup-orphaned-transactions`,
    {
      method: "POST",

      headers: {
        Authorization:
          `Bearer ${token}`,
      },
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      "Yetim kayıtlar temizlenemedi"
    );
  }

  return data;
}

async function yearEndRequest(token, apartmentId, path, options = {}) {
  const response = await fetch(`${API_URL}/year-end/apartment/${apartmentId}/${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Hesap işlemi gerçekleştirilemedi.");
  return data;
}

export function previewYearTransfer(token, apartmentId, year) {
  return yearEndRequest(token, apartmentId, `preview?year=${encodeURIComponent(year)}`);
}

export function approveYearTransfer(token, apartmentId, year, fingerprint) {
  return yearEndRequest(token, apartmentId, "transfer", {
    method: "POST", body: JSON.stringify({ year: Number(year), fingerprint, confirmed: true }),
  });
}

export function getPersonDebtAccounts(token, apartmentId, year) {
  return yearEndRequest(token, apartmentId, `people?year=${encodeURIComponent(year)}`);
}
