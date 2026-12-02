export const isIsoDate = function (str) {
  if (!/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z/.test(str)) return false;
  const d = new Date(str);
  return d instanceof Date && !isNaN(d.getTime()) && d.toISOString() === str; // valid date 
}

export const range = (start, end, step) => {
  var range = [];
  var typeofStart = typeof start;
  var typeofEnd = typeof end;

  if (step === 0) {
    throw TypeError("Step cannot be zero.");
  }

  if (typeofStart == "undefined" || typeofEnd == "undefined") {
    throw TypeError("Must pass start and end arguments.");
  } else if (typeofStart != typeofEnd) {
    throw TypeError("Start and end arguments must be of same type.");
  }

  typeof step == "undefined" && (step = 1);

  if (end < start) {
    step = -step;
  }

  if (typeofStart == "number") {

    while (step > 0 ? end >= start : end <= start) {
      range.push(start);
      start += step;
    }

  } else if (typeofStart == "string") {

    if (start.length != 1 || end.length != 1) {
      throw TypeError("Only strings with one character are supported.");
    }

    start = start.charCodeAt(0);
    end = end.charCodeAt(0);

    while (step > 0 ? end >= start : end <= start) {
      range.push(String.fromCharCode(start));
      start += step;
    }

  } else {
    throw TypeError("Only string and number types are supported");
  }

  return range;

}
String.prototype.addSlashes = function () {
  //no need to do (str+'') anymore because 'this' can only be a string
  return this.replace(/[\\"']/g, '\\$&').replace(/\u0000/g, '\\0');
}
function addSlashes(object) {
  return (typeof object === 'object' ? JSON.stringify(object) : object).addSlashes();
}

export const generateNeo4jProps = ((object) => {
  return Object.keys(object).map((x) => {
    return `c.${x}=${typeof object[x] === 'number' || typeof object[x] === 'boolean' ? object[x] : "\"" + addSlashes(object[x]) + "\""}`
  }).join(",")
})


String.prototype.hashCode = function () {
  var hash = 0,
    i, chr;
  if (this.length === 0) return hash;
  for (i = 0; i < this.length; i++) {
    chr = this.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0; // Convert to 32bit integer
  }
  return hash;
}

export function format(date) {
  if (!(date instanceof Date)) {
    throw new Error('Invalid "date" argument. You must pass a date instance')
  }

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

Date.prototype.addDays = function (days) {
  var date = new Date(this.valueOf());
  date.setDate(date.getDate() + days);
  return date;
}


export function getLocalISOString(date) {
  const offset = date.getTimezoneOffset()
  const offsetAbs = Math.abs(offset)
  const isoString = new Date(date.getTime() - offset * 60 * 1000).toISOString()
  return `${isoString.slice(0, -1)}${offset > 0 ? '-' : '+'}${String(Math.floor(offsetAbs / 60)).padStart(2, '0')}:${String(offsetAbs % 60).padStart(2, '0')}`
}

export function getSqlTimeZoneFromTimezone(timezone) {
  if (typeof timezone === 'string' && timezone.trim() !== '') {
    return `AT TIME ZONE '${timezone}'`
  }
  return "";
}

export function getVoltageFaultNameFromFaultNo(faultNo) {
  try {
    switch (faultNo) {
      case 1:
        return "Power Fault"
        break;
      case 2:
        return "Phase Fault / Phase reversal fault"
        break;
      case 3:
        return "Under voltage fault"
        break;
      case 4:
        return "Over voltage fault"
        break;
      default:
        return "Others"
        break;
    }
  } catch (error) {
    return "other"
  }
}

export function getCurrentFaultNameFromFaultNo(faultNo) {
  try {
    switch (faultNo) {
      case 1:
        return "Under current fault"
        break;
      case 2:
        return "Over current fault"
        break;
      default:
        return "Others"
        break;
    }
  } catch (error) {
    return "other"
  }
}


export function safeParseArray(str) {
  let parsed;

  try {
    parsed = JSON.parse(str);
    if (!Array.isArray(parsed)) {
      return []
    }
  } catch (error) {
    return [];
  }

  return parsed;
}


export const StringifyNeo4jJson = (object) => {
  try {
    const json = JSON.stringify(object);
    return json.replace(/"([^"]+)":/g, '$1:');
  } catch (error) {
    console.log(error)
  }
}


export function getDateInTimeZone(timeZone, date = new Date()) {
  const options = {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  };

  const formatter = new Intl.DateTimeFormat([], options);
  const formattedDate = formatter.format(date);

  // Convert formattedDate to a new Date object
  const [month, day, year, hour, minute, second] = formattedDate.match(/\d+/g);
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
}


// export function getTimezoneOffset(timeZone, date = new Date()) {
//   const dtf = new Intl.DateTimeFormat('en-US', {
//     timeZone,
//     year: 'numeric',
//     month: '2-digit',
//     day: '2-digit',
//     hour: '2-digit',
//     minute: '2-digit',
//     second: '2-digit',
//   });

//   const [{ value: month }, , { value: day }, , { value: year }, , { value: hour }, , { value: minute }, , { value: second }] = dtf.formatToParts(date);

//   // Create a new date object based on the formatted date parts
//   const utcDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second));

//   // Calculate the time-zone offset in minutes
//   const offset = (utcDate - date) / 60000;

//   return offset;
// }

export function getTimezoneOffset(timezone, now = new Date()) {
  const tzDate = new Date(now.toLocaleString('en-US', { timeZone: timezone }));
  const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));

  // Calculate the difference in minutes
  const offset = (tzDate - utcDate) / (1000 * 60);

  // const offsetHours = Math.floor(Math.abs(offset) / 60);
  // const offsetMinutes = Math.abs(offset) % 60;
  // const sign = offset >= 0 ? "+" : "-";
  return offset;
}

// Create a mapping of alphabet to number
const alphabetToNumberMap = {
  1: 'A', 2: 'B', 3: 'C', 4: 'D', 5: 'E', 6: 'F', 7: 'G', 8: 'H', 9: 'I', 10: 'J',
  11: 'K', 12: 'L', 13: 'M', 14: 'N', 15: 'O', 16: 'P', 17: 'Q', 18: 'R', 19: 'S', 20: 'T',
  21: 'U', 22: 'V', 23: 'W', 24: 'X', 25: 'Y', 26: 'Z'
};

// Function to get the alphabet from the number
export function getAlphabetFromNumber(number) {
  return alphabetToNumberMap[number] || null;
}

export function getTimeZoneInfo(tz) {
  try {
    if (!tz) {
      tz = "Asia/Kolkata"
    }
    let offSet = Math.ceil(getTimezoneOffset(tz));
    return { "serverEpoch": Date.now(), offset: offSet };
  } catch (error) {
    return {}
  }
}