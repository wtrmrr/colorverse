// JavaScript Document

//1. When we click the hamburger, run a funcrion
//2. Inside function , we are going to add and remove the class of .open
//3. make sur e our link doesn't jump the page to the top
//
$('.menu_toggle, .header').on('click', function() {
  $('.menu').toggleClass('open')
})

$('.menu_toggle, .header').on('click', function() {
  $('.menu_toggle').toggleClass('hide')
  return false
})


$('.nav-b').on('click', function() {
	$('.informationLW').toggleClass('open2')
	return false
})




$('.nav-b').on('click', function() {
	$('.insta').toggleClass('open2')
	return false
})

$('.question').on('click', function() {
	$('.colorguide, .x_out').addClass('open3')

})

$('.question').on('click', function() {
	$('.question').toggleClass('hide')
	return false
	

})

$('.x_out').on('click', function() {
	$('.colorguide, .x_out').removeClass('open3')

})


$('.x_out').on('click', function() {
	$('.question').toggleClass('hide')

})



