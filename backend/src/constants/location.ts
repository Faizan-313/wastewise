const ValidLocationHierarchy: Readonly<
	Record<string, Readonly<Record<string, readonly string[]>>>
> = {
	india: {
		"andhra pradesh": [
			"visakhapatnam",
			"vijayawada",
			"guntur",
			"tirupati",
			"nellore",
			"kurnool",
		],
		"arunachal pradesh": ["itanagar", "naharlagun", "pasighat", "tawang"],
		assam: [
			"guwahati",
			"silchar",
			"dibrugarh",
			"jorhat",
			"tezpur",
			"tinsukia",
			"nagaon",
			"dispur",
			"diphu",
		],
		bihar: [
			"patna",
			"gaya",
			"muzaffarpur",
			"bhagalpur",
			"darbhanga",
			"purnia",
		],
		chhattisgarh: ["raipur", "bilaspur", "durg", "bhilai", "korba"],
		goa: ["panaji", "margao", "vasco da gama", "mapusa"],
		gujarat: [
			"ahmedabad",
			"surat",
			"vadodara",
			"rajkot",
			"gandhinagar",
			"bhavnagar",
			"jamnagar",
		],
		haryana: [
			"gurugram",
			"faridabad",
			"panipat",
			"ambala",
			"hisar",
			"rohtak",
			"karnal",
		],
		"himachal pradesh": ["shimla", "dharamshala", "manali", "solan", "mandi"],
		jharkhand: ["ranchi", "jamshedpur", "dhanbad", "bokaro", "deoghar"],
		karnataka: [
			"bengaluru",
			"mysuru",
			"mangaluru",
			"hubballi",
			"belagavi",
			"shivamogga",
			"tumakuru",
		],
		kerala: [
			"thiruvananthapuram",
			"kochi",
			"kozhikode",
			"thrissur",
			"kollam",
			"alappuzha",
			"kannur",
			"palakkad",
		],
		"madhya pradesh": [
			"indore",
			"bhopal",
			"jabalpur",
			"gwalior",
			"ujjain",
			"sagar",
		],
		maharashtra: [
			"mumbai",
			"pune",
			"nagpur",
			"nashik",
			"thane",
			"navi mumbai",
			"aurangabad",
			"kolhapur",
			"solapur",
			"amravati",
		],
		manipur: ["imphal", "thoubal", "bishnupur"],
		meghalaya: ["shillong", "tura", "jowai"],
		mizoram: ["aizawl", "lunglei", "champhai"],
		nagaland: ["kohima", "dimapur", "mokokchung"],
		odisha: ["bhubaneswar", "cuttack", "rourkela", "sambalpur", "berhampur"],
		punjab: [
			"amritsar",
			"ludhiana",
			"jalandhar",
			"patiala",
			"bathinda",
			"mohali",
		],
		rajasthan: [
			"jaipur",
			"jodhpur",
			"udaipur",
			"kota",
			"ajmer",
			"bikaner",
			"alwar",
		],
		sikkim: ["gangtok", "namchi", "gyalshing"],
		"tamil nadu": [
			"chennai",
			"coimbatore",
			"madurai",
			"tiruchirappalli",
			"salem",
			"tirunelveli",
			"erode",
			"vellore",
			"thanjavur",
		],
		telangana: [
			"hyderabad",
			"warangal",
			"karimnagar",
			"nizamabad",
			"khammam",
		],
		tripura: ["agartala", "dharmanagar", "udaipur"],
		"uttar pradesh": [
			"lucknow",
			"kanpur",
			"agra",
			"varanasi",
			"prayagraj",
			"noida",
			"ghaziabad",
			"meerut",
			"gorakhpur",
			"bareilly",
			"mathura",
			"aligarh",
		],
		uttarakhand: [
			"dehradun",
			"haridwar",
			"rishikesh",
			"nainital",
			"haldwani",
			"roorkee",
		],
		"west bengal": [
			"kolkata",
			"howrah",
			"durgapur",
			"asansol",
			"siliguri",
			"darjeeling",
			"kharagpur",
		],
		// Union Territories
		"andaman and nicobar islands": ["port blair"],
		chandigarh: ["chandigarh"],
		"dadra and nagar haveli and daman and diu": ["daman", "diu", "silvassa"],
		delhi: ["new delhi"],
		"jammu and kashmir": [
			"srinagar",
			"jammu",
			"anantnag",
			"baramulla",
			"kupwara",
			"budgam",
			"pulwama",
			"udhampur",
		],
		ladakh: ["leh", "kargil"],
		lakshadweep: ["kavaratti"],
		puducherry: ["puducherry", "karaikal"],
	},
};

const ValidLocationCountries = Object.keys(ValidLocationHierarchy);

const ValidLocationStates = Object.values(ValidLocationHierarchy).flatMap(
	(states) => Object.keys(states),
);

const ValidLocationCities = Array.from(
	new Set(
		Object.values(ValidLocationHierarchy).flatMap((states) =>
			Object.values(states).flat(),
		),
	),
);

/**
 * Validates that country, state, and city exist and belong to each other.
 */
function isValidLocationHierarchy(
	country: string,
	state: string,
	city: string,
): boolean {
	const normalizedCountry = country.trim().toLowerCase();
	const normalizedState = state.trim().toLowerCase();
	const normalizedCity = city.trim().toLowerCase();

	const states = Object.hasOwn(ValidLocationHierarchy, normalizedCountry)
		? ValidLocationHierarchy[normalizedCountry]
		: undefined;
	if (!states) {
		return false;
	}

	const cities = Object.hasOwn(states, normalizedState)
		? states[normalizedState]
		: undefined;
	if (!cities) {
		return false;
	}

	return cities.includes(normalizedCity);
}

export {
	ValidLocationHierarchy,
	ValidLocationCountries,
	ValidLocationStates,
	ValidLocationCities,
	isValidLocationHierarchy,
};
