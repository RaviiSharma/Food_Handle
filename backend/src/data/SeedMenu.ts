import type { MenuCategory } from "../config/constants.js";

export interface SeedMenuItem {
  name: string;
  description: string;
  price: number;
  category: MenuCategory;
  image: string;
  available: boolean;
}

const seedMenu: SeedMenuItem[] = [
  // =====================================================
  // ICE CREAM - 10
  // =====================================================

  {
    name: "Classic Vanilla Ice Cream",
    description: "Creamy vanilla ice cream with a smooth and rich taste.",
    price: 80,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Vanilla_ice_cream.jpg",
    available: true,
  },
  {
    name: "Chocolate Ice Cream",
    description: "Rich and creamy chocolate ice cream for chocolate lovers.",
    price: 90,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Gelato_ice_cream.jpg",
    available: true,
  },
  {
    name: "Mango Ice Cream",
    description: "Refreshing mango flavoured ice cream made for summer cravings.",
    price: 90,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mango_ice_cream.jpg",
    available: true,
  },
  {
    name: "Strawberry Ice Cream",
    description: "Sweet and fruity strawberry ice cream with a creamy texture.",
    price: 90,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Strawberry_Icecream.jpg",
    available: true,
  },
  {
    name: "Pistachio Ice Cream",
    description: "Creamy pistachio ice cream with a delicious nutty flavour.",
    price: 100,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Pistachio_ice_cream.jpg",
    available: true,
  },
  {
    name: "Kesar Kulfi",
    description: "Traditional Indian kulfi with a dense creamy texture.",
    price: 90,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Kulfi.jpg",
    available: true,
  },
  {
    name: "Mango Kulfi",
    description: "Traditional kulfi blended with the flavour of ripe mangoes.",
    price: 100,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mango_Kulfi.jpg",
    available: true,
  },
  {
    name: "Pista Kulfi",
    description: "Rich Indian kulfi topped with pistachio flavour.",
    price: 100,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Pista_Kulfi.jpg",
    available: true,
  },
  {
    name: "Ube Ice Cream",
    description: "Creamy purple yam flavoured ice cream with a unique sweet taste.",
    price: 120,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Ube_Ice_Cream_%28Philippines%29_02.jpg",
    available: true,
  },
  {
    name: "Vanilla Cone",
    description: "Classic vanilla ice cream served in a crispy cone.",
    price: 70,
    category: "Ice Cream",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/VanillaIceCream.jpg",
    available: true,
  },


  // =====================================================
  // MUSHROOM - 10
  // =====================================================

  {
    name: "Mushroom Curry",
    description: "Soft mushrooms cooked in a rich Indian onion tomato gravy.",
    price: 160,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mushroom_Curry.jpg",
    available: true,
  },
  {
    name: "Mushroom Biryani",
    description: "Fragrant basmati rice cooked with mushrooms and aromatic spices.",
    price: 180,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/MushroomBiryani.jpg",
    available: true,
  },
  {
    name: "Mushroom Biryani Special",
    description: "Spicy mushroom biryani prepared with herbs and whole spices.",
    price: 200,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mushroom_Biryani.JPG",
    available: true,
  },
  {
    name: "Mushroom Fry",
    description: "Crispy and spicy mushroom fry with Indian masalas.",
    price: 150,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mushroom_fry_recipe.jpg",
    available: true,
  },
  {
    name: "Natural Mushroom Fry",
    description: "Fresh mushrooms lightly fried with aromatic spices.",
    price: 150,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Natural_Mushroom_fry.jpg",
    available: true,
  },
  {
    name: "Mushroom Tikka",
    description: "Marinated mushrooms grilled with Indian tandoori spices.",
    price: 190,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mushroom_tikk%C4%81_at_Kitchen_of_Awadh%2C_DLF_Phase_4%2C_Gurgaon_%282025-09-28%29.jpg",
    available: true,
  },
  {
    name: "Mushroom Masala",
    description: "Mushrooms cooked with onions, tomatoes, herbs and Indian spices.",
    price: 170,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Pulaoandmashroommasala_Rayagada_Odisha_0013.jpg",
    available: true,
  },
  {
    name: "Mushroom Masala Dosa",
    description: "Crispy dosa filled with spicy mushroom masala.",
    price: 160,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mushroom_Masala_Dosa.jpg",
    available: true,
  },
  {
    name: "Button Mushroom Fry",
    description: "Tender button mushrooms tossed with spicy masala.",
    price: 160,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Button_mushroom_fry.jpg",
    available: true,
  },
  {
    name: "Creamy Mushroom Curry",
    description: "Mushrooms cooked in a creamy and mildly spiced gravy.",
    price: 180,
    category: "Mushroom",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Creamy_Mushroom_Curry.jpg",
    available: true,
  },


  // =====================================================
  // SOUTH INDIAN - 10
  // =====================================================

  {
    name: "Masala Dosa",
    description: "Crispy dosa filled with spicy potato masala served with chutney and sambar.",
    price: 100,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/MASALA_DOSA.jpg",
    available: true,
  },
  {
    name: "Idli Sambar",
    description: "Soft steamed idlis served with hot sambar and coconut chutney.",
    price: 80,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/IDli.jpg",
    available: true,
  },
  {
    name: "Medu Vada",
    description: "Crispy urad dal vada served with sambar and chutney.",
    price: 80,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Medu_Vada.jpg",
    available: true,
  },
  {
    name: "Plain Uttapam",
    description: "Soft and thick South Indian pancake served with chutney.",
    price: 90,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Uttapam.jpg",
    available: true,
  },
  {
    name: "Ven Pongal",
    description: "Traditional rice and lentil dish cooked with ghee and spices.",
    price: 100,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Venpongal.jpg",
    available: true,
  },
  {
    name: "Appam",
    description: "Soft and fluffy rice pancakes served with delicious chutney.",
    price: 100,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Appam_with_red_chutney-Mangalore-Karnataka-DSC002.jpg",
    available: true,
  },
  {
    name: "Akki Roti",
    description: "Traditional Karnataka rice flour roti cooked on a hot tawa.",
    price: 100,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Akki_roti.jpg",
    available: true,
  },
  {
    name: "Rava Idli",
    description: "Soft steamed semolina idlis served with sambar and chutney.",
    price: 90,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Rava_Idli.jpg",
    available: true,
  },
  {
    name: "Rava Dosa",
    description: "Thin and crispy dosa made with semolina and served with chutney.",
    price: 110,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/South_Indian_Rava_Dosa.jpg",
    available: true,
  },
  {
    name: "South Indian Filter Coffee",
    description: "Strong aromatic filter coffee prepared in traditional South Indian style.",
    price: 60,
    category: "South Indian",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/South_Indian_Filter_Coffee.jpg",
    available: true,
  },


  // =====================================================
  // FAST FOOD - 10
  // =====================================================

  {
    name: "Veg Burger",
    description: "Crispy vegetable patty with lettuce, sauces and fresh vegetables.",
    price: 100,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Awesome_Burger.jpg",
    available: true,
  },
  {
    name: "Classic Burger",
    description: "Juicy burger with fresh vegetables, cheese and creamy sauces.",
    price: 130,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Burger_007.jpg",
    available: true,
  },
  {
    name: "Egg Roll",
    description: "Soft flatbread roll filled with egg, onions and spicy sauces.",
    price: 90,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Egg_Roll_1414.JPG",
    available: true,
  },
  {
    name: "Grilled Chicken Sandwich",
    description: "Grilled chicken with creamy sauce served between toasted bread.",
    price: 160,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Grilled_Chicken_Sandwich.jpg",
    available: true,
  },
  {
    name: "Veg Momos",
    description: "Steamed dumplings stuffed with seasoned vegetables.",
    price: 100,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Folk_Cuisine_of_India_-_Steamed_Momos.jpg",
    available: true,
  },
  {
    name: "Chicken Momos",
    description: "Steamed dumplings filled with juicy seasoned chicken.",
    price: 140,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Indian_Dumplings_-_KOLKATA.jpg",
    available: true,
  },
  {
    name: "Ragda Patties",
    description: "Crispy potato patties topped with spicy ragda and chutneys.",
    price: 110,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Ragda_pattice.JPG",
    available: true,
  },
  {
    name: "Tawa Sandwich",
    description: "Spicy grilled sandwich loaded with vegetables and sauces.",
    price: 100,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Spicy_tawa_sandwich.jpg",
    available: true,
  },
  {
    name: "Chicken & French Fries",
    description: "Crispy chicken served with golden french fries.",
    price: 190,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/YUMMY_CHICKEN_N_FRENCH_FRY_WITH_PEPSI.jpg",
    available: true,
  },
  {
    name: "Pav Bhaji",
    description: "Spicy mashed vegetable curry served with buttered pav.",
    price: 120,
    category: "Fast Food",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Pav_bhaji.png",
    available: true,
  },


  // =====================================================
  // SNACKS - 10
  // =====================================================

  {
    name: "Aloo Puri",
    description: "Crispy puris served with spicy potato curry.",
    price: 80,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Aloopuri.jpg",
    available: true,
  },
  {
    name: "Bhel Puri",
    description: "Crunchy puffed rice mixed with chutneys, vegetables and spices.",
    price: 70,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Bhel_Puri%2C_a_common_evening_snack.jpg",
    available: true,
  },
  {
    name: "Besan Sev",
    description: "Crispy gram flour sev seasoned with Indian spices.",
    price: 60,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Besan_ke_sev.JPG",
    available: true,
  },
  {
    name: "Masala Bonda",
    description: "Crispy fried potato and gram flour snack with chutney.",
    price: 70,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Bonda_masala_from_Gandhi_bazaar_Basavanagudi.jpg",
    available: true,
  },
  {
    name: "Indian Snack Platter",
    description: "A delicious selection of popular Indian evening snacks.",
    price: 120,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Indian_Snacks.jpg",
    available: true,
  },
  {
    name: "South Indian Mixture",
    description: "Crunchy spicy mixture with nuts and traditional Indian flavours.",
    price: 70,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mixture_%28the_Indian_snack%29_in_Chennai.JPG",
    available: true,
  },
  {
    name: "Murukku",
    description: "Traditional crispy South Indian spiral snack.",
    price: 60,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Murukku_or_Chakli.jpg",
    available: true,
  },
  {
    name: "Onion Pakora",
    description: "Crispy onion fritters made with gram flour and spices.",
    price: 80,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Onion_Pakora.JPG",
    available: true,
  },
  {
    name: "Pani Puri",
    description: "Crispy puris filled with spicy tangy water and potato stuffing.",
    price: 70,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Panipuri-MB40.jpg",
    available: true,
  },
  {
    name: "Potato Bajji",
    description: "Crispy potato slices coated in spiced gram flour batter.",
    price: 70,
    category: "Snacks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Potato_bajji_picture.JPG",
    available: true,
  },


  // =====================================================
  // DRINKS - 10
  // =====================================================

  {
    name: "Mango Juice",
    description: "Refreshing chilled mango juice made with ripe mangoes.",
    price: 80,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Mango_juice.JPG",
    available: true,
  },
  {
    name: "Orange Juice",
    description: "Fresh and refreshing orange juice served chilled.",
    price: 80,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Orangejuice.jpg",
    available: true,
  },
  {
    name: "Fresh Lemonade",
    description: "Refreshing lemon drink with a perfect balance of sweet and tangy.",
    price: 60,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Lemonade.png",
    available: true,
  },
  {
    name: "Nimbu Pani",
    description: "Classic Indian lemon drink with lemon, sugar, salt and mint.",
    price: 50,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Nimbu_pani.JPG",
    available: true,
  },
  {
    name: "Sweet Lassi",
    description: "Cool and creamy yogurt-based Indian drink.",
    price: 80,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Lassi.jpg",
    available: true,
  },
  {
    name: "Masala Chai",
    description: "Hot Indian tea prepared with milk and aromatic spices.",
    price: 50,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Masala_chai.jpg",
    available: true,
  },
  {
    name: "Indian Tea",
    description: "Classic hot Indian milk tea served fresh.",
    price: 40,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Indian_Tea.jpg",
    available: true,
  },
  {
    name: "Cold Coffee",
    description: "Chilled creamy coffee blended with milk and ice.",
    price: 100,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Cold_coffees.jpg",
    available: true,
  },
  {
    name: "Sugarcane Juice",
    description: "Freshly pressed sugarcane juice served chilled.",
    price: 70,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Sugarcane_juice.jpg",
    available: true,
  },
  {
    name: "Tender Coconut Water",
    description: "Fresh tender coconut water served naturally chilled.",
    price: 70,
    category: "Drinks",
    image: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Tender_Coconut_Water.jpg",
    available: true,
  },
];

export default seedMenu;
