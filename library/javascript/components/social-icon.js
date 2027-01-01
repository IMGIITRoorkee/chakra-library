let socialIconToNormalIcon =  new Map();
socialIconToNormalIcon.set('facebook_icon', 'facebook_logo');
socialIconToNormalIcon.set('twitter_icon', 'twitter_logo');
socialIconToNormalIcon.set('instagram_icon', 'instagram_logo');
socialIconToNormalIcon.set('youtube_icon', 'youtube_logo');
socialIconToNormalIcon.set('linkedin_icon', 'linkedin_logo');
socialIconToNormalIcon.set('web_icon', 'web_logo');
socialIconToNormalIcon.set('telegram_icon', 'telegram_logo');

let socialIconToAlt = new Map();
socialIconToAlt.set('facebook_icon', 'Facebook');
socialIconToAlt.set('twitter_icon', 'Twitter');
socialIconToAlt.set('instagram_icon', 'Instagram');
socialIconToAlt.set('youtube_icon', 'YouTube');
socialIconToAlt.set('linkedin_icon', 'LinkedIn');
socialIconToAlt.set('web_icon', 'Website');
socialIconToAlt.set('telegram_icon', 'Telegram');

let links = document.querySelectorAll(".ui.social-icon");
for (let link of links) {
    let a = link.classList[2];
    
    let image = document.createElement("img");
    image.className = 'ui icon';
    image.setAttribute('data-icon', socialIconToNormalIcon.get(a));
    image.setAttribute('alt', socialIconToAlt.get(a) || '');
    link.appendChild(image);

}
