// Common items, most common first, so suggestions work before Tote has learned yours.
const IDEAS = {
  food: `Milk,Eggs,Bread,Bananas,Butter,Chicken breast,Onions,Tomatoes,Cheese,Rice,Apples,Potatoes,Yogurt,Coffee,Garlic,Pasta,Olive oil,Avocados,Spinach,Lemons,
Carrots,Lettuce,Cucumber,Bell peppers,Broccoli,Mushrooms,Strawberries,Blueberries,Grapes,Oranges,Limes,Ginger,Cilantro,Green onions,Celery,Sweet potatoes,Zucchini,Cauliflower,Corn,Green beans,
Kale,Cabbage,Asparagus,Brussels sprouts,Eggplant,Okra,Radishes,Beets,Peas,Jalapeños,Green chilies,Curry leaves,Mint,Basil,Parsley,Rosemary,Thyme,Dill,Raspberries,Blackberries,
Mangoes,Pineapple,Watermelon,Cantaloupe,Peaches,Pears,Plums,Cherries,Kiwis,Pomegranate,Papaya,Coconut,Dates,Raisins,
Almond milk,Oat milk,Soy milk,Coconut milk,Buttermilk,Half and half,Heavy cream,Whipped cream,Sour cream,Cream cheese,Cottage cheese,Greek yogurt,Mozzarella,Cheddar,Parmesan,Feta,Paneer,Ghee,Tofu,Tempeh,Hummus,
Ground beef,Ground turkey,Chicken thighs,Rotisserie chicken,Steak,Bacon,Sausages,Ham,Turkey,Salami,Pork chops,Lamb,Salmon,Shrimp,Tuna,Cod,Tilapia,
Bagels,Tortillas,Pita bread,Naan,English muffins,Croissants,Hamburger buns,Hot dog buns,Sourdough,Baguette,
Flour,Sugar,Brown sugar,Salt,Black pepper,Baking powder,Baking soda,Yeast,Vanilla extract,Honey,Maple syrup,Cornstarch,Breadcrumbs,Oats,Cereal,Granola,Pancake mix,Quinoa,Couscous,Basmati rice,Brown rice,Lentils,Chickpeas,Black beans,Kidney beans,
Spaghetti,Macaroni,Noodles,Ramen,Pasta sauce,Tomato paste,Canned tomatoes,Chicken broth,Vegetable broth,Soup,Peanut butter,Almond butter,Jam,Nutella,Ketchup,Mustard,Mayonnaise,Hot sauce,Soy sauce,Vinegar,Balsamic vinegar,Salad dressing,Salsa,Guacamole,Pickles,Olives,Pesto,Sriracha,Sesame oil,Vegetable oil,Avocado oil,Cooking spray,
Cumin,Turmeric,Paprika,Chili powder,Cinnamon,Oregano,Garam masala,Coriander powder,Cardamom,Bay leaves,Garlic powder,Red pepper flakes,
Almonds,Cashews,Walnuts,Peanuts,Pistachios,Pecans,Chia seeds,Trail mix,Chips,Tortilla chips,Crackers,Popcorn,Pretzels,Cookies,Granola bars,Protein bars,Chocolate,Dark chocolate,Candy,Ice cream,
Frozen vegetables,Frozen fruit,Frozen berries,Frozen pizza,Frozen peas,Waffles,Dumplings,French fries,
Water,Sparkling water,Orange juice,Apple juice,Lemonade,Tea,Green tea,Soda,Coconut water,Kombucha,Beer,Wine,Ice,
Paper towels,Toilet paper,Tissues,Napkins,Trash bags,Dish soap,Dishwasher pods,Laundry detergent,Dryer sheets,Fabric softener,Bleach,Sponges,All-purpose cleaner,Glass cleaner,Disinfecting wipes,Aluminum foil,Plastic wrap,Parchment paper,Ziploc bags,Paper plates,Batteries,Light bulbs,
Hand soap,Body wash,Shampoo,Conditioner,Toothpaste,Toothbrush,Dental floss,Mouthwash,Deodorant,Lotion,Sunscreen,Razors,Shaving cream,Cotton swabs,Band-Aids,Ibuprofen,Vitamins,Diapers,Baby wipes,Baby food,Dog food,Cat food,Cat litter,Flowers`,
  trip: `Passport,Phone charger,Underwear,Socks,Toothbrush,Toothpaste,T-shirts,Medications,Wallet,Headphones,Jacket,Pants,Shoes,Pajamas,Deodorant,Sunscreen,Sunglasses,Water bottle,Power bank,Laptop,
Laptop charger,Shorts,Sweater,Belt,Hat,Swimsuit,Sandals,Hiking boots,Umbrella,Rain jacket,Gloves,Scarf,Dress,Dress shirt,Watch,Watch charger,Travel adapter,Camera,Book,Kindle,Tablet,
Shampoo,Conditioner,Body wash,Lotion,Lip balm,Razor,Hairbrush,Makeup,Contact lenses,Glasses,Hand sanitizer,Tissues,First aid kit,Bug spray,Earplugs,Eye mask,Neck pillow,Snacks,Gum,Laundry bag,Travel documents,Boarding pass,Driver's license,Cash,Keys,House keys,
Tent,Sleeping bag,Sleeping pad,Flashlight,Headlamp,Camp stove,Matches,Cooler,Towel,Beach towel`,
};
for (const kind in IDEAS) IDEAS[kind] = IDEAS[kind].split(',').map(s => s.trim());
